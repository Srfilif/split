import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { AUTOROLE_LIMITS, AUTOROLE_TARGETS, autoRolesConfigSchema } from '@split/contracts';
import type { AutoRoleRule, AutoRolesConfig, FieldDescriptor, GuildStructure } from '@split/contracts';
import { useAutoRoles, useOverview, useSaveAutoRoles } from '../../api/queries';
import { Card, ErrorBox, GhostButton, PageTitle, PrimaryButton, Spinner, Switch } from '../../components/ui';
import { ModuleField } from '../modules/fields';

const TARGET_LABEL = { humans: 'Solo personas', bots: 'Solo bots', all: 'Personas y bots' } as const;

function newId(): string {
    return Math.random().toString(36).slice(2, 10).padEnd(8, 'x');
}

function field(key: string, label: string, type: FieldDescriptor['type']): FieldDescriptor {
    return { key, label, type } as FieldDescriptor;
}

function Editor(props: {
    guildId: string;
    initial: AutoRolesConfig;
    scheduled: number;
    structure: GuildStructure;
}): React.JSX.Element {
    const save = useSaveAutoRoles(props.guildId);
    const [config, setConfig] = useState<AutoRolesConfig>(props.initial);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const update = (change: Partial<AutoRolesConfig>): void => {
        setConfig({ ...config, ...change });
        setDirty(true);
        setError(null);
    };
    const patchRule = (index: number, change: Partial<AutoRoleRule>): void =>
        update({ rules: config.rules.map((rule, i) => (i === index ? { ...rule, ...change } : rule)) });

    const submit = (event: React.FormEvent): void => {
        event.preventDefault();
        const parsed = autoRolesConfigSchema.safeParse(config);
        if (!parsed.success) {
            setError(
                `${parsed.error.issues[0]?.path.join('.') ?? ''}: ${parsed.error.issues[0]?.message ?? 'datos inválidos'}`,
            );
            return;
        }
        save.mutate(parsed.data, { onSuccess: () => setDirty(false) });
    };

    return (
        <form onSubmit={submit} className="space-y-6 pb-24">
            <PageTitle title="Autoroles" subtitle="Roles que se dan automáticamente a quien entra al servidor." />

            <Card className="flex items-center justify-between gap-4">
                <div>
                    <p className="font-semibold text-white">Autoroles activos</p>
                    <p className="text-sm text-muted">
                        Se aplican a cada nuevo miembro, también a los bots si la regla lo indica.
                    </p>
                </div>
                <Switch
                    checked={config.enabled}
                    onChange={(enabled) => update({ enabled })}
                    label="Autoroles activos"
                />
            </Card>

            <Card className="space-y-4">
                <div>
                    <h2 className="font-semibold text-white">Reglas</h2>
                    <p className="text-sm text-muted">Cada regla da un rol, al instante o tras esperar un tiempo.</p>
                </div>
                {config.rules.length === 0 ? <p className="text-sm text-muted">Sin reglas todavía.</p> : null}
                {config.rules.map((rule, index) => (
                    <div
                        key={rule.id}
                        className="grid gap-3 rounded-xl border border-line/70 bg-bg p-3 sm:grid-cols-[1.4fr_1fr_9rem_auto] sm:items-end"
                    >
                        <ModuleField
                            field={field('roleId', 'Rol', 'role')}
                            value={rule.roleId}
                            onChange={(value) => patchRule(index, { roleId: String(value ?? '') })}
                            structure={props.structure}
                        />
                        <label className="block">
                            <span className="mb-1.5 block text-sm font-medium text-zinc-100">Aplica a</span>
                            <select
                                className="input"
                                value={rule.target}
                                onChange={(e) => patchRule(index, { target: e.target.value as AutoRoleRule['target'] })}
                            >
                                {AUTOROLE_TARGETS.map((target) => (
                                    <option key={target} value={target}>
                                        {TARGET_LABEL[target]}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block">
                            <span className="mb-1.5 block text-sm font-medium text-zinc-100">Esperar (min)</span>
                            <input
                                type="number"
                                className="input"
                                min={0}
                                max={AUTOROLE_LIMITS.maxDelayMinutes}
                                value={rule.delayMinutes}
                                onChange={(e) =>
                                    patchRule(index, { delayMinutes: Math.max(0, Number(e.target.value)) })
                                }
                            />
                        </label>
                        <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => update({ rules: config.rules.filter((_, i) => i !== index) })}
                        >
                            Quitar
                        </button>
                    </div>
                ))}
                {config.rules.length < AUTOROLE_LIMITS.rules ? (
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                            update({
                                rules: [
                                    ...config.rules,
                                    { id: newId(), roleId: '', target: 'humans', delayMinutes: 0 },
                                ],
                            })
                        }
                    >
                        + Añadir regla ({config.rules.length}/{AUTOROLE_LIMITS.rules})
                    </button>
                ) : null}
                <p className="text-xs text-muted">
                    El rol del bot debe estar por encima de cada rol que dé. Los retrasos se guardan en la base de datos
                    y sobreviven reinicios del bot.
                </p>
            </Card>

            <Card className="space-y-2">
                <h2 className="font-semibold text-white">Roles temporales</h2>
                <p className="text-sm text-muted">
                    Dale un rol a alguien por un tiempo con{' '}
                    <code className="rounded bg-raised px-1.5 font-mono text-white">/temprole dar</code> (por ejemplo,
                    7d). El bot lo quita solo al vencer, incluso si se reinicia. Con{' '}
                    <code className="rounded bg-raised px-1.5 font-mono text-white">/temprole lista</code> ves lo
                    pendiente de un miembro.
                </p>
                <p className="text-sm text-muted">
                    Cambios de rol programados ahora mismo:{' '}
                    <span className="font-semibold text-white">{props.scheduled}</span>
                </p>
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
                        {dirty ? (
                            <GhostButton
                                onClick={() => {
                                    setConfig(props.initial);
                                    setDirty(false);
                                    setError(null);
                                }}
                            >
                                Descartar
                            </GhostButton>
                        ) : null}
                        <PrimaryButton type="submit" disabled={!dirty || save.isPending}>
                            {save.isPending ? 'Guardando…' : 'Guardar cambios'}
                        </PrimaryButton>
                    </div>
                </div>
            </div>
        </form>
    );
}

export function AutoRolesPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const state = useAutoRoles(guildId);
    const overview = useOverview(guildId);
    if (state.isPending || overview.isPending) return <Spinner />;
    if (state.error || overview.error)
        return (
            <ErrorBox
                error={state.error ?? overview.error}
                retry={() => {
                    void state.refetch();
                    void overview.refetch();
                }}
            />
        );
    return (
        <Editor
            guildId={guildId}
            initial={state.data.config}
            scheduled={state.data.scheduled}
            structure={overview.data.structure}
        />
    );
}
