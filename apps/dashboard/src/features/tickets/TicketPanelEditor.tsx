import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    BUTTON_STYLES,
    DEFAULT_PANEL_CONFIG,
    QUESTION_STYLES,
    TICKET_LIMITS,
    ticketPanelWriteSchema,
} from '@split/contracts';
import type {
    FieldDescriptor,
    GuildStructure,
    TicketButton,
    TicketMessage,
    TicketPanelConfig,
    TicketQuestion,
} from '@split/contracts';
import { useOverview, useSaveTicketPanel, useTicketPanels } from '../../api/queries';
import {
    ErrorBox,
    Field,
    GhostButton,
    PageTitle,
    PrimaryButton,
    Section,
    Spinner,
    ToggleRow,
} from '../../components/ui';
import { MessageEditor } from '../messages/MessageEditor';
import { sanitizeTemplate } from '../messages/template';
import { ModuleField } from '../modules/fields';

interface Draft {
    name: string;
    channelId: string;
    config: TicketPanelConfig;
}

const STYLE_LABEL = { primary: 'Azul', secondary: 'Gris', success: 'Verde', danger: 'Rojo' } as const;
const TEXT_FIELDS: Array<[keyof TicketPanelConfig['texts'], string, string]> = [
    ['open', 'Mensaje de apertura', 'Se envía cuando se abre un ticket (opcional).'],
    ['claim', 'Mensaje de asunción', 'Se envía cuando alguien del soporte asume el ticket.'],
    ['closeConfirm', 'Confirmación de cierre', 'Se muestra al pulsar Cerrar.'],
    ['close', 'Mensaje de cierre', 'Se envía cuando el ticket se cierra.'],
    [
        'control',
        'Mensaje de control',
        'Se envía con los botones Reabrir y Eliminar tras cerrar (si hay categoría de cerrados).',
    ],
    ['delete', 'Mensaje de eliminación', 'Se envía antes de eliminar el canal.'],
];

function field(
    key: string,
    label: string,
    type: FieldDescriptor['type'],
    extra: Partial<FieldDescriptor> = {},
): FieldDescriptor {
    return { key, label, type, ...extra } as FieldDescriptor;
}

function ButtonsEditor(props: {
    buttons: TicketButton[];
    panels: Array<{ id: number; name: string }>;
    selfId: number | null;
    onChange: (buttons: TicketButton[]) => void;
}): React.JSX.Element {
    const { buttons, onChange } = props;
    const patch = (index: number, change: Partial<TicketButton>): void =>
        onChange(buttons.map((button, i) => (i === index ? { ...button, ...change } : button)));
    return (
        <div className="space-y-3">
            {buttons.map((button, index) => (
                <div
                    key={index}
                    className="grid gap-2 rounded-xl border border-line/70 bg-bg p-3 sm:grid-cols-[1fr_5rem_8rem_1fr_auto]"
                >
                    <input
                        className="input"
                        aria-label="Texto del botón"
                        placeholder="Texto"
                        maxLength={80}
                        value={button.label}
                        onChange={(e) => patch(index, { label: e.target.value })}
                    />
                    <input
                        className="input"
                        aria-label="Emoji"
                        placeholder="Emoji"
                        maxLength={8}
                        value={button.emoji ?? ''}
                        onChange={(e) => patch(index, { emoji: e.target.value || null })}
                    />
                    <select
                        className="input"
                        aria-label="Color"
                        value={button.style}
                        onChange={(e) => patch(index, { style: e.target.value as TicketButton['style'] })}
                    >
                        {BUTTON_STYLES.map((style) => (
                            <option key={style} value={style}>
                                {STYLE_LABEL[style]}
                            </option>
                        ))}
                    </select>
                    <select
                        className="input"
                        aria-label="Panel objetivo"
                        value={button.targetPanelId ?? ''}
                        onChange={(e) =>
                            patch(index, { targetPanelId: e.target.value ? Number(e.target.value) : null })
                        }
                    >
                        <option value="">Este panel</option>
                        {props.panels
                            .filter((panel) => panel.id !== props.selfId)
                            .map((panel) => (
                                <option key={panel.id} value={panel.id}>
                                    {panel.name}
                                </option>
                            ))}
                    </select>
                    <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={buttons.length <= 1}
                        onClick={() => onChange(buttons.filter((_, i) => i !== index))}
                    >
                        Quitar
                    </button>
                </div>
            ))}
            {buttons.length < TICKET_LIMITS.buttons ? (
                <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                        onChange([
                            ...buttons,
                            { label: 'Abrir ticket', emoji: null, style: 'primary', targetPanelId: null },
                        ])
                    }
                >
                    + Agregar botón ({buttons.length}/{TICKET_LIMITS.buttons})
                </button>
            ) : null}
        </div>
    );
}

function QuestionsEditor(props: {
    questions: TicketQuestion[];
    onChange: (questions: TicketQuestion[]) => void;
}): React.JSX.Element {
    const { questions, onChange } = props;
    const patch = (index: number, change: Partial<TicketQuestion>): void =>
        onChange(questions.map((question, i) => (i === index ? { ...question, ...change } : question)));
    return (
        <div className="space-y-3">
            {questions.length === 0 ? (
                <p className="text-sm text-muted">Sin preguntas: el ticket se abre directamente al pulsar el botón.</p>
            ) : null}
            {questions.map((question, index) => (
                <div key={index} className="space-y-2 rounded-xl border border-line/70 bg-bg p-3">
                    <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
                        <input
                            className="input"
                            aria-label="Pregunta"
                            placeholder="Pregunta (máx. 45)"
                            maxLength={45}
                            value={question.label}
                            onChange={(e) => patch(index, { label: e.target.value })}
                        />
                        <select
                            className="input"
                            aria-label="Tipo"
                            value={question.style}
                            onChange={(e) => patch(index, { style: e.target.value as TicketQuestion['style'] })}
                        >
                            {QUESTION_STYLES.map((style) => (
                                <option key={style} value={style}>
                                    {style === 'short' ? 'Línea corta' : 'Párrafo'}
                                </option>
                            ))}
                        </select>
                    </div>
                    <input
                        className="input"
                        aria-label="Placeholder"
                        placeholder="Texto de ayuda (opcional)"
                        maxLength={100}
                        value={question.placeholder ?? ''}
                        onChange={(e) => patch(index, { placeholder: e.target.value || null })}
                    />
                    <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-sm text-muted">
                            <input
                                type="checkbox"
                                className="accent-brand"
                                checked={question.required}
                                onChange={(e) => patch(index, { required: e.target.checked })}
                            />
                            Obligatoria
                        </label>
                        <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onChange(questions.filter((_, i) => i !== index))}
                        >
                            Quitar
                        </button>
                    </div>
                </div>
            ))}
            {questions.length < TICKET_LIMITS.questions ? (
                <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                        onChange([...questions, { label: '', placeholder: null, style: 'paragraph', required: true }])
                    }
                >
                    + Agregar pregunta ({questions.length}/{TICKET_LIMITS.questions})
                </button>
            ) : null}
        </div>
    );
}

function Editor(props: {
    guildId: string;
    panelId: number | null;
    initial: Draft;
    structure: GuildStructure;
    guildName: string;
    others: Array<{ id: number; name: string }>;
}): React.JSX.Element {
    const navigate = useNavigate();
    const save = useSaveTicketPanel(props.guildId);
    const [draft, setDraft] = useState<Draft>(props.initial);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const config = draft.config;
    const structure = props.structure;

    const update = (change: Partial<Draft>): void => {
        setDraft({ ...draft, ...change });
        setDirty(true);
        setError(null);
    };
    const setConfig = (change: Partial<TicketPanelConfig>): void => update({ config: { ...draft.config, ...change } });
    const setMessage =
        (key: 'panelMessage' | 'welcome') =>
        (field: string, value: unknown): void =>
            setConfig({ [key]: { ...draft.config[key], [field]: value } } as Partial<TicketPanelConfig>);

    const submit = (event: React.FormEvent): void => {
        event.preventDefault();
        const clean: Draft = {
            ...draft,
            config: {
                ...draft.config,
                panelMessage: {
                    ...draft.config.panelMessage,
                    template: sanitizeTemplate(draft.config.panelMessage.template),
                },
                welcome: { ...draft.config.welcome, template: sanitizeTemplate(draft.config.welcome.template) },
            },
        };
        const parsed = ticketPanelWriteSchema.safeParse(clean);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            setError(`${issue?.path.join('.') ?? ''}: ${issue?.message ?? 'datos inválidos'}`);
            return;
        }
        save.mutate(
            { id: props.panelId, body: parsed.data },
            {
                onSuccess: (saved) => {
                    setDirty(false);
                    if (props.panelId === null) void navigate(`../${saved.id}`, { replace: true });
                },
            },
        );
    };

    const messageValues = (message: TicketMessage): Record<string, unknown> => ({ ...message });

    return (
        <form onSubmit={submit} className="space-y-6 pb-24">
            <PageTitle
                title={props.panelId === null ? 'Nuevo panel' : draft.name || 'Panel'}
                subtitle="Configura cómo se abren y gestionan los tickets de este panel."
            />

            <Section title="Panel" help="Dónde se muestra y quién lo atiende.">
                <Field label="Nombre del panel" help="Para encontrarlo en el dashboard y en los botones.">
                    <input
                        className="input"
                        maxLength={TICKET_LIMITS.panelName}
                        value={draft.name}
                        onChange={(e) => update({ name: e.target.value })}
                        required
                    />
                </Field>
                <ModuleField
                    field={field('channelId', 'Canal del panel', 'channel', {
                        help: 'El canal donde se mostrará el panel.',
                    })}
                    value={draft.channelId}
                    onChange={(value) => update({ channelId: String(value ?? '') })}
                    structure={structure}
                />
                <ModuleField
                    field={field('supportRoleIds', 'Roles de soporte', 'roles-multi', {
                        help: 'Ven y gestionan los tickets. Vacío: solo administradores.',
                    })}
                    value={config.supportRoleIds}
                    onChange={(value) => setConfig({ supportRoleIds: value as string[] })}
                    structure={structure}
                />
            </Section>

            <Section title="Mensaje del panel" help="Lo que ven los miembros junto a los botones.">
                <MessageEditor
                    kind="ticket"
                    guildName={props.guildName}
                    values={messageValues(config.panelMessage)}
                    structure={structure}
                    onChange={setMessage('panelMessage')}
                />
            </Section>

            <Section title="Botones" help="Hasta 5 botones. Cada uno abre un ticket de este panel o de otro.">
                <ButtonsEditor
                    buttons={config.buttons}
                    panels={props.others}
                    selfId={props.panelId}
                    onChange={(buttons) => setConfig({ buttons })}
                />
            </Section>

            <Section
                title="Formulario"
                help="Preguntas que se muestran al abrir un ticket (hasta 5). Las respuestas se publican en el ticket."
            >
                <QuestionsEditor questions={config.questions} onChange={(questions) => setConfig({ questions })} />
            </Section>

            <Section title="Configuración del ticket" help="Cómo se crean, nombran y organizan los tickets.">
                <ModuleField
                    field={field('openCategoryId', 'Categoría de tickets abiertos', 'category', {
                        help: 'Vacío: la categoría del canal donde se pulsó el botón.',
                    })}
                    value={config.openCategoryId ?? null}
                    onChange={(value) => setConfig({ openCategoryId: (value as string | null) || null })}
                    structure={structure}
                />
                <ModuleField
                    field={field('closedCategoryId', 'Categoría de tickets cerrados', 'category', {
                        help: 'Con categoría, el ticket se archiva con botones Reabrir/Eliminar. Vacío: el canal se elimina.',
                    })}
                    value={config.closedCategoryId ?? null}
                    onChange={(value) => setConfig({ closedCategoryId: (value as string | null) || null })}
                    structure={structure}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nombre del canal" help="Variables: {number}, {user.name}, {panel.name}.">
                        <input
                            className="input"
                            maxLength={TICKET_LIMITS.channelName}
                            value={config.channelName}
                            onChange={(e) => setConfig({ channelName: e.target.value })}
                        />
                    </Field>
                    <Field label="Tickets por miembro" help="Cuántos puede tener abiertos a la vez en este panel.">
                        <input
                            type="number"
                            className="input"
                            min={1}
                            max={TICKET_LIMITS.maxPerMember}
                            value={config.maxPerMember}
                            onChange={(e) => setConfig({ maxPerMember: Number(e.target.value) })}
                        />
                    </Field>
                </div>
            </Section>

            <Section
                title="Mensaje de bienvenida"
                help="Se envía dentro del ticket al abrirlo. Variables: {user.mention}, {panel.name}, {ticket.number}."
            >
                <MessageEditor
                    kind="ticket"
                    guildName={props.guildName}
                    values={messageValues(config.welcome)}
                    structure={structure}
                    onChange={setMessage('welcome')}
                />
                <ToggleRow
                    label="Botón de cerrar"
                    help="Muestra el botón Cerrar en el mensaje de bienvenida."
                    checked={config.showCloseButton}
                    onChange={(value) => setConfig({ showCloseButton: value })}
                />
                <ToggleRow
                    label="Botón de asumir"
                    help="Muestra el botón Asumir (requiere tener activada la asunción)."
                    checked={config.showClaimButton}
                    onChange={(value) => setConfig({ showClaimButton: value })}
                />
            </Section>

            <Section title="Características" help="Comportamiento del ticket.">
                <ToggleRow
                    label="Asumir tickets"
                    help="El soporte puede asumir un ticket para mostrar quién lo atiende."
                    checked={config.claimEnabled}
                    onChange={(value) => setConfig({ claimEnabled: value })}
                />
                <ToggleRow
                    label="Pedir confirmación"
                    help="Evita cerrar un ticket por error."
                    checked={config.confirmClose}
                    onChange={(value) => setConfig({ confirmClose: value })}
                />
                <ToggleRow
                    label="Cerrar cuando el miembro se va"
                    help="Cierra sus tickets si abandona el servidor."
                    checked={config.closeOnLeave}
                    onChange={(value) => setConfig({ closeOnLeave: value })}
                />
            </Section>

            <Section title="Registros y transcripciones">
                <ModuleField
                    field={field('logChannelId', 'Canal de registros', 'channel', {
                        help: 'El bot anota ahí las aperturas, cierres y eliminaciones.',
                    })}
                    value={config.logChannelId ?? null}
                    onChange={(value) => setConfig({ logChannelId: (value as string | null) || null })}
                    structure={structure}
                />
                <ModuleField
                    field={field('transcriptChannelId', 'Canal de transcripciones', 'channel', {
                        help: 'Donde se envía la transcripción al cerrar.',
                    })}
                    value={config.transcriptChannelId ?? null}
                    onChange={(value) => setConfig({ transcriptChannelId: (value as string | null) || null })}
                    structure={structure}
                />
            </Section>

            <Section
                title="Mensajes"
                help="Variables: {user.mention}, {user.name}, {panel.name}, {ticket.number}, {staff.mention}, {reason}."
            >
                {TEXT_FIELDS.map(([key, label, help]) => (
                    <Field key={key} label={label} help={help}>
                        <textarea
                            className="input min-h-20 resize-y"
                            maxLength={TICKET_LIMITS.statusMessage}
                            value={config.texts[key]}
                            onChange={(e) => setConfig({ texts: { ...config.texts, [key]: e.target.value } })}
                        />
                    </Field>
                ))}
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
                        <GhostButton onClick={() => void navigate('..')}>Volver</GhostButton>
                        <PrimaryButton type="submit" disabled={!dirty || save.isPending}>
                            {save.isPending ? 'Guardando…' : 'Guardar panel'}
                        </PrimaryButton>
                    </div>
                </div>
            </div>
        </form>
    );
}

export function TicketPanelEditor(): React.JSX.Element {
    const { guildId = '', panelId: rawId = 'new' } = useParams();
    const panels = useTicketPanels(guildId);
    const overview = useOverview(guildId);

    if (panels.isPending || overview.isPending) return <Spinner />;
    if (panels.error || overview.error) {
        return (
            <ErrorBox
                error={panels.error ?? overview.error}
                retry={() => {
                    void panels.refetch();
                    void overview.refetch();
                }}
            />
        );
    }

    const id = rawId === 'new' ? null : Number(rawId);
    const existing = id === null ? null : panels.data.panels.find((panel) => panel.id === id);
    if (id !== null && !existing) return <ErrorBox error={new Error('El panel no existe')} />;

    const initial: Draft = existing
        ? { name: existing.name, channelId: existing.channelId, config: existing.config }
        : { name: '', channelId: '', config: DEFAULT_PANEL_CONFIG };

    return (
        <Editor
            key={rawId}
            guildId={guildId}
            panelId={id}
            initial={initial}
            structure={overview.data.structure}
            guildName={overview.data.guild.name}
            others={panels.data.panels.map((panel) => ({ id: panel.id, name: panel.name }))}
        />
    );
}
