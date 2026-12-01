import { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
    VERIFICATION_LIMITS,
    VERIFICATION_MODES,
    verificationConfigIssues,
    verificationWriteSchema,
} from '@split/contracts';
import type { FieldDescriptor, GuildStructure, VerificationConfig, VerificationMode } from '@split/contracts';
import { useOverview, usePublishVerification, useSaveVerification, useVerification } from '../../api/queries';
import {
    Badge,
    Card,
    ErrorBox,
    Field,
    GhostButton,
    PageTitle,
    PrimaryButton,
    Section,
    Spinner,
    Switch,
} from '../../components/ui';
import { MessageEditor } from '../messages/MessageEditor';
import { sanitizeTemplate } from '../messages/template';
import { ModuleField } from '../modules/fields';

const MODE_INFO: Record<VerificationMode, { label: string; help: string }> = {
    BUTTON: { label: 'Botón', help: 'Un clic. Filtra poco, pero evita el acceso automático al servidor.' },
    CAPTCHA: { label: 'Captcha', help: 'Escribir el código de una imagen. Frena a los bots sencillos.' },
    QUESTION: { label: 'Pregunta', help: 'Responder una pregunta (por ejemplo, sobre las reglas).' },
};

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
    initial: VerificationConfig;
    structure: GuildStructure;
    guildName: string;
    state: { publishedAt: string | null; publishRequestedAt: string | null; publishError: string | null };
}): React.JSX.Element {
    const save = useSaveVerification(props.guildId);
    const publish = usePublishVerification(props.guildId);
    const [config, setConfig] = useState<VerificationConfig>(props.initial);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const structure = props.structure;

    const update = (change: Partial<VerificationConfig>): void => {
        setConfig({ ...config, ...change });
        setDirty(true);
        setError(null);
    };
    const issues = verificationConfigIssues(config);

    const submit = (event: React.FormEvent): void => {
        event.preventDefault();
        const clean = {
            ...config,
            panelMessage: { ...config.panelMessage, template: sanitizeTemplate(config.panelMessage.template) },
        };
        const parsed = verificationWriteSchema.safeParse(clean);
        if (!parsed.success) {
            setError(
                `${parsed.error.issues[0]?.path.join('.') ?? ''}: ${parsed.error.issues[0]?.message ?? 'datos inválidos'}`,
            );
            return;
        }
        save.mutate(parsed.data, { onSuccess: () => setDirty(false) });
    };

    const messageChange = (key: string, value: unknown): void =>
        update({ panelMessage: { ...config.panelMessage, [key]: value } });

    return (
        <form onSubmit={submit} className="space-y-6 pb-24">
            <PageTitle
                title="Verificación"
                subtitle="Filtra a los nuevos miembros antes de darles acceso al servidor."
            />

            <Card className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <p className="font-semibold text-white">Verificación activa</p>
                        <p className="text-sm text-muted">
                            Con ella activa, los nuevos miembros reciben el rol de no verificado y deben verificarse.
                        </p>
                    </div>
                    <Switch
                        checked={config.enabled}
                        onChange={(enabled) => update({ enabled })}
                        label="Verificación activa"
                    />
                </div>
                {issues.length > 0 ? (
                    <ul
                        className="list-inside list-disc rounded-lg bg-amber/10 px-3 py-2 text-sm text-amber"
                        role="status"
                    >
                        {issues.map((issue) => (
                            <li key={issue}>{issue}</li>
                        ))}
                    </ul>
                ) : null}
                <p className="text-xs text-muted">
                    Necesita que el rol del bot esté por encima de los roles de verificado y no verificado, con permiso
                    para gestionar roles. Para expulsar, también el permiso de expulsar miembros.
                </p>
            </Card>

            <Section title="Método" help="Cómo demuestran los miembros que son personas.">
                <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Método de verificación">
                    {VERIFICATION_MODES.map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            role="radio"
                            aria-checked={config.mode === mode}
                            onClick={() => update({ mode })}
                            className={`rounded-lg border p-3 text-left transition-colors ${config.mode === mode ? 'border-brand bg-brand/10' : 'border-line/70 hover:border-brand-soft/50'}`}
                        >
                            <span className="block text-sm font-semibold text-white">{MODE_INFO[mode].label}</span>
                            <span className="mt-0.5 block text-xs text-muted">{MODE_INFO[mode].help}</span>
                        </button>
                    ))}
                </div>
                {config.mode === 'QUESTION' ? (
                    <>
                        <Field label="Pregunta">
                            <input
                                className="input"
                                maxLength={VERIFICATION_LIMITS.question}
                                value={config.question}
                                onChange={(e) => update({ question: e.target.value })}
                            />
                        </Field>
                        <Field
                            label="Respuestas válidas"
                            help="Una por línea. No distingue mayúsculas, tildes ni signos."
                        >
                            <textarea
                                className="input min-h-24 resize-y"
                                value={config.answers.join('\n')}
                                onChange={(e) =>
                                    update({
                                        answers: e.target.value
                                            .split('\n')
                                            .map((line) => line.trim())
                                            .filter(Boolean)
                                            .slice(0, VERIFICATION_LIMITS.answers),
                                    })
                                }
                            />
                        </Field>
                    </>
                ) : null}
                {config.mode !== 'BUTTON' ? (
                    <Field
                        label="Intentos permitidos"
                        help="Al agotarlos, el miembro debe esperar a que caduque el reto (5 minutos)."
                    >
                        <input
                            type="number"
                            className="input max-w-32"
                            min={1}
                            max={VERIFICATION_LIMITS.maxAttempts}
                            value={config.maxAttempts}
                            onChange={(e) => update({ maxAttempts: Number(e.target.value) })}
                        />
                    </Field>
                ) : null}
            </Section>

            <Section title="Roles" help="Qué roles se dan y se quitan.">
                <ModuleField
                    field={field('verifiedRoleId', 'Rol de verificado', 'role', {
                        help: 'Se da al completar la verificación.',
                    })}
                    value={config.verifiedRoleId ?? null}
                    onChange={(value) => update({ verifiedRoleId: (value as string | null) || null })}
                    structure={structure}
                />
                <ModuleField
                    field={field('unverifiedRoleId', 'Rol de no verificado (opcional)', 'role', {
                        help: 'Se da al entrar y se quita al verificarse. Útil para ocultar canales.',
                    })}
                    value={config.unverifiedRoleId ?? null}
                    onChange={(value) => update({ unverifiedRoleId: (value as string | null) || null })}
                    structure={structure}
                />
            </Section>

            <Section title="Protección" help="Filtros adicionales contra cuentas sospechosas.">
                <Field
                    label="Antigüedad mínima de la cuenta (días)"
                    help="Las cuentas de Discord más nuevas no pueden verificarse aún. 0 = sin mínimo."
                >
                    <input
                        type="number"
                        className="input max-w-32"
                        min={0}
                        max={VERIFICATION_LIMITS.maxAccountAgeDays}
                        value={config.minAccountAgeDays}
                        onChange={(e) => update({ minAccountAgeDays: Number(e.target.value) })}
                    />
                </Field>
                <Field
                    label="Expulsar si no se verifica en (minutos)"
                    help="Solo expulsa a quien recibió el rol de no verificado al entrar, nunca a los miembros antiguos. 0 = no expulsar."
                >
                    <input
                        type="number"
                        className="input max-w-32"
                        min={0}
                        max={VERIFICATION_LIMITS.maxKickMinutes}
                        value={config.kickAfterMinutes}
                        onChange={(e) => update({ kickAfterMinutes: Number(e.target.value) })}
                    />
                </Field>
                <ModuleField
                    field={field('logChannelId', 'Canal de registros (opcional)', 'channel', {
                        help: 'Aquí se anota cada verificación completada.',
                    })}
                    value={config.logChannelId ?? null}
                    onChange={(value) => update({ logChannelId: (value as string | null) || null })}
                    structure={structure}
                />
            </Section>

            <Section title="Panel" help="El mensaje con el botón que verán los nuevos miembros.">
                <ModuleField
                    field={field('panelChannelId', 'Canal del panel', 'channel')}
                    value={config.panelChannelId ?? null}
                    onChange={(value) => update({ panelChannelId: (value as string | null) || null })}
                    structure={structure}
                />
                <Field label="Texto del botón">
                    <input
                        className="input max-w-xs"
                        maxLength={VERIFICATION_LIMITS.buttonLabel}
                        value={config.buttonLabel}
                        onChange={(e) => update({ buttonLabel: e.target.value })}
                    />
                </Field>
                <MessageEditor
                    kind="ticket"
                    guildName={props.guildName}
                    values={{ ...config.panelMessage }}
                    structure={structure}
                    onChange={messageChange}
                />
                <div className="flex flex-wrap items-center gap-3 border-t border-line/60 pt-4">
                    <button
                        type="button"
                        className="btn btn-primary"
                        disabled={
                            dirty ||
                            publish.isPending ||
                            props.state.publishRequestedAt !== null ||
                            !config.panelChannelId
                        }
                        onClick={() => publish.mutate()}
                    >
                        {props.state.publishedAt ? 'Volver a publicar el panel' : 'Publicar el panel'}
                    </button>
                    {props.state.publishRequestedAt ? (
                        <Badge tone="off">Publicando…</Badge>
                    ) : props.state.publishedAt ? (
                        <Badge tone="on">Publicado</Badge>
                    ) : (
                        <Badge tone="off">Sin publicar</Badge>
                    )}
                    {dirty ? <span className="text-xs text-amber">Guarda los cambios antes de publicar.</span> : null}
                </div>
                {props.state.publishError ? (
                    <p className="rounded-lg bg-red/10 px-3 py-2 text-sm text-red" role="alert">
                        No se pudo publicar: {props.state.publishError}
                    </p>
                ) : null}
                {publish.error ? <ErrorBox error={publish.error} /> : null}
            </Section>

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

export function VerificationPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const state = useVerification(guildId);
    const overview = useOverview(guildId);

    if (state.isPending || overview.isPending) return <Spinner />;
    if (state.error || overview.error) {
        return (
            <ErrorBox
                error={state.error ?? overview.error}
                retry={() => {
                    void state.refetch();
                    void overview.refetch();
                }}
            />
        );
    }
    return (
        <Editor
            key={state.data.publishedAt ?? 'new'}
            guildId={guildId}
            initial={state.data.config}
            structure={overview.data.structure}
            guildName={overview.data.guild.name}
            state={state.data}
        />
    );
}
