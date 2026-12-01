import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AUTOROLE_LIMITS, ROLE_MENU_MODES, roleMenuWriteSchema } from '@split/contracts';
import type { FieldDescriptor, GuildStructure, RoleMenuConfig, RoleMenuItem } from '@split/contracts';
import { useOverview, useRoleMenus, useSaveRoleMenu } from '../../api/queries';
import { Card, ErrorBox, Field, GhostButton, PageTitle, PrimaryButton, Spinner } from '../../components/ui';
import { MessageEditor } from '../messages/MessageEditor';
import { sanitizeTemplate } from '../messages/template';
import { ModuleField } from '../modules/fields';

interface Draft {
    name: string;
    channelId: string;
    config: RoleMenuConfig;
}

/** Valores por defecto del menú (el esquema exige un rol, que se sustituye por una fila vacía para rellenar). */
const DEFAULT_CONFIG: RoleMenuConfig = roleMenuWriteSchema.shape.config.parse({
    items: [{ roleId: '000000000000000000', label: 'x' }],
});
const MODE_LABEL = { dropdown: 'Desplegable', buttons: 'Botones' } as const;

function field(
    key: string,
    label: string,
    type: FieldDescriptor['type'],
    extra: Partial<FieldDescriptor> = {},
): FieldDescriptor {
    return { key, label, type, ...extra } as FieldDescriptor;
}

function Editor(props: {
    guildId: string;
    menuId: number | null;
    initial: Draft;
    structure: GuildStructure;
    guildName: string;
}): React.JSX.Element {
    const navigate = useNavigate();
    const save = useSaveRoleMenu(props.guildId);
    const [draft, setDraft] = useState<Draft>(props.initial);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { config } = draft;

    const update = (change: Partial<Draft>): void => {
        setDraft({ ...draft, ...change });
        setDirty(true);
        setError(null);
    };
    const setConfig = (change: Partial<RoleMenuConfig>): void => update({ config: { ...config, ...change } });
    const patchItem = (index: number, change: Partial<RoleMenuItem>): void =>
        setConfig({ items: config.items.map((item, i) => (i === index ? { ...item, ...change } : item)) });

    const submit = (event: React.FormEvent): void => {
        event.preventDefault();
        const clean = {
            ...draft,
            config: { ...config, message: { ...config.message, template: sanitizeTemplate(config.message.template) } },
        };
        const parsed = roleMenuWriteSchema.safeParse(clean);
        if (!parsed.success) {
            setError(
                `${parsed.error.issues[0]?.path.join('.') ?? ''}: ${parsed.error.issues[0]?.message ?? 'datos inválidos'}`,
            );
            return;
        }
        save.mutate(
            { id: props.menuId, body: parsed.data },
            {
                onSuccess: (saved) => {
                    setDirty(false);
                    if (props.menuId === null) void navigate(`../${saved.id}`, { replace: true });
                },
            },
        );
    };

    return (
        <form onSubmit={submit} className="space-y-6 pb-24">
            <PageTitle
                title={props.menuId === null ? 'Nuevo menú de roles' : draft.name || 'Menú de roles'}
                subtitle="Los miembros eligen sus roles desde el mensaje publicado."
            />

            <Card className="space-y-5">
                <Field label="Nombre" help="Para encontrarlo en el dashboard.">
                    <input
                        className="input"
                        maxLength={100}
                        value={draft.name}
                        onChange={(e) => update({ name: e.target.value })}
                        required
                    />
                </Field>
                <ModuleField
                    field={field('channelId', 'Canal', 'channel', { help: 'Dónde se publica el menú.' })}
                    value={draft.channelId}
                    onChange={(value) => update({ channelId: String(value ?? '') })}
                    structure={props.structure}
                />
                <Field label="Tipo">
                    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de menú">
                        {ROLE_MENU_MODES.map((mode) => (
                            <button
                                key={mode}
                                type="button"
                                role="radio"
                                aria-checked={config.mode === mode}
                                onClick={() => setConfig({ mode })}
                                className={`rounded-lg border p-3 text-left transition-colors ${config.mode === mode ? 'border-brand bg-brand/10' : 'border-line/70 hover:border-brand-soft/50'}`}
                            >
                                <span className="block text-sm font-semibold text-white">{MODE_LABEL[mode]}</span>
                                <span className="mt-0.5 block text-xs text-muted">
                                    {mode === 'dropdown'
                                        ? 'Una lista; se eligen varios y se actualizan todos a la vez.'
                                        : 'Un botón por rol que lo da o lo quita al pulsarlo.'}
                                </span>
                            </button>
                        ))}
                    </div>
                </Field>
                {config.mode === 'dropdown' ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Texto del desplegable">
                            <input
                                className="input"
                                maxLength={AUTOROLE_LIMITS.placeholder}
                                value={config.placeholder}
                                onChange={(e) => setConfig({ placeholder: e.target.value })}
                            />
                        </Field>
                        <Field
                            label="Roles que se pueden tener a la vez"
                            help="1 = excluyentes (elegir uno quita los demás del menú)."
                        >
                            <input
                                type="number"
                                className="input"
                                min={1}
                                max={AUTOROLE_LIMITS.menuRoles}
                                value={config.maxSelect}
                                onChange={(e) => setConfig({ maxSelect: Math.max(1, Number(e.target.value)) })}
                            />
                        </Field>
                    </div>
                ) : null}
            </Card>

            <Card className="space-y-4">
                <div>
                    <h2 className="font-semibold text-white">Roles del menú</h2>
                    <p className="text-sm text-muted">
                        Hasta {AUTOROLE_LIMITS.menuRoles}. El rol del bot debe estar por encima de todos ellos.
                    </p>
                </div>
                {config.items.map((item, index) => (
                    <div
                        key={index}
                        className="grid gap-3 rounded-xl border border-line/70 bg-bg p-3 sm:grid-cols-[1.3fr_1fr_5rem_auto] sm:items-end"
                    >
                        <ModuleField
                            field={field('roleId', 'Rol', 'role')}
                            value={item.roleId}
                            onChange={(value) => patchItem(index, { roleId: String(value ?? '') })}
                            structure={props.structure}
                        />
                        <label className="block">
                            <span className="mb-1.5 block text-sm font-medium text-zinc-100">Etiqueta</span>
                            <input
                                className="input"
                                maxLength={AUTOROLE_LIMITS.menuLabel}
                                value={item.label}
                                onChange={(e) => patchItem(index, { label: e.target.value })}
                            />
                        </label>
                        <label className="block">
                            <span className="mb-1.5 block text-sm font-medium text-zinc-100">Emoji</span>
                            <input
                                className="input"
                                maxLength={8}
                                value={item.emoji ?? ''}
                                onChange={(e) => patchItem(index, { emoji: e.target.value || null })}
                            />
                        </label>
                        <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={config.items.length <= 1}
                            onClick={() => setConfig({ items: config.items.filter((_, i) => i !== index) })}
                        >
                            Quitar
                        </button>
                        {config.mode === 'dropdown' ? (
                            <input
                                className="input sm:col-span-4"
                                placeholder="Descripción (opcional)"
                                maxLength={AUTOROLE_LIMITS.menuDescription}
                                value={item.description ?? ''}
                                onChange={(e) => patchItem(index, { description: e.target.value || null })}
                                aria-label="Descripción"
                            />
                        ) : null}
                    </div>
                ))}
                {config.items.length < AUTOROLE_LIMITS.menuRoles ? (
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                            setConfig({
                                items: [...config.items, { roleId: '', label: '', emoji: null, description: null }],
                            })
                        }
                    >
                        + Añadir rol ({config.items.length}/{AUTOROLE_LIMITS.menuRoles})
                    </button>
                ) : null}
            </Card>

            <Card className="space-y-4">
                <h2 className="font-semibold text-white">Mensaje</h2>
                <MessageEditor
                    kind="ticket"
                    guildName={props.guildName}
                    values={{ ...config.message }}
                    structure={props.structure}
                    onChange={(key, value) => setConfig({ message: { ...config.message, [key]: value } })}
                />
            </Card>

            {error ? (
                <p className="text-sm text-red" role="alert">
                    {error}
                </p>
            ) : null}
            {save.error ? <ErrorBox error={save.error} /> : null}

            <div
                className={`fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-surface/95 backdrop-blur transition-transform lg:left-[17rem] ${dirty || save.isSuccess ? 'translate-y-0' : 'translate-y-full'}`}
            >
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
                    <p className="text-sm" role="status">
                        {dirty ? (
                            <span className="text-amber">Tienes cambios sin guardar</span>
                        ) : (
                            <span className="text-green">Guardado correctamente</span>
                        )}
                    </p>
                    <div className="flex gap-2">
                        <GhostButton onClick={() => void navigate('..')}>Volver</GhostButton>
                        <PrimaryButton type="submit" disabled={!dirty || save.isPending}>
                            {save.isPending ? 'Guardando…' : 'Guardar menú'}
                        </PrimaryButton>
                    </div>
                </div>
            </div>
        </form>
    );
}

export function RoleMenuEditor(): React.JSX.Element {
    const { guildId = '', menuId: rawId = 'new' } = useParams();
    const menus = useRoleMenus(guildId);
    const overview = useOverview(guildId);
    if (menus.isPending || overview.isPending) return <Spinner />;
    if (menus.error || overview.error)
        return (
            <ErrorBox
                error={menus.error ?? overview.error}
                retry={() => {
                    void menus.refetch();
                    void overview.refetch();
                }}
            />
        );

    const id = rawId === 'new' ? null : Number(rawId);
    const existing = id === null ? null : menus.data.menus.find((menu) => menu.id === id);
    if (id !== null && !existing) return <ErrorBox error={new Error('El menú no existe')} />;

    // Un menú con datos antiguos o corruptos se edita desde cero en vez de romper la página.
    const base = existing?.config ?? {
        ...DEFAULT_CONFIG,
        items: [{ roleId: '', label: '', emoji: null, description: null }],
    };
    const initial: Draft = { name: existing?.name ?? '', channelId: existing?.channelId ?? '', config: base };
    return (
        <Editor
            key={rawId}
            guildId={guildId}
            menuId={id}
            initial={initial}
            structure={overview.data.structure}
            guildName={overview.data.guild.name}
        />
    );
}
