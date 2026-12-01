import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FORM_LIMITS, QUESTION_TYPES, defaultFormConfig, formWriteSchema } from '@split/contracts';
import type { FieldDescriptor, FormConfig, FormQuestion, FormType, GuildStructure } from '@split/contracts';
import { useForms, useOverview, useSaveForm } from '../../api/queries';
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
import { ModuleField } from '../modules/fields';

interface Draft {
    type: FormType;
    name: string;
    config: FormConfig;
}

const TYPE_LABEL: Record<FormQuestion['type'], string> = {
    short: 'Respuesta corta',
    paragraph: 'Párrafo',
    choice: 'Opción única',
    multiple: 'Opciones múltiples',
};

function field(
    key: string,
    label: string,
    type: FieldDescriptor['type'],
    extra: Partial<FieldDescriptor> = {},
): FieldDescriptor {
    return { key, label, type, ...extra } as FieldDescriptor;
}

function newId(): string {
    return Math.random().toString(36).slice(2, 10).padEnd(8, 'x');
}

/** `datetime-local` trabaja sin zona: el dashboard guarda y muestra siempre UTC. */
function toInput(iso: string | null | undefined): string {
    return iso ? iso.slice(0, 16) : '';
}
function fromInput(value: string): string | null {
    return value ? `${value}:00.000Z` : null;
}

function QuestionsEditor(props: {
    questions: FormQuestion[];
    onChange: (questions: FormQuestion[]) => void;
}): React.JSX.Element {
    const { questions, onChange } = props;
    const patch = (index: number, change: Partial<FormQuestion>): void =>
        onChange(questions.map((question, i) => (i === index ? { ...question, ...change } : question)));
    const move = (index: number, to: number): void => {
        if (to < 0 || to >= questions.length) return;
        const next = [...questions];
        const [item] = next.splice(index, 1);
        next.splice(to, 0, item as FormQuestion);
        onChange(next);
    };

    return (
        <div className="space-y-4">
            {questions.map((question, index) => (
                <div key={question.id} className="space-y-3 rounded-xl border border-line/70 bg-bg p-4">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">{index + 1}.</span>
                        <span className="flex gap-1">
                            <button
                                type="button"
                                aria-label="Subir"
                                className="btn btn-ghost btn-sm"
                                onClick={() => move(index, index - 1)}
                            >
                                ↑
                            </button>
                            <button
                                type="button"
                                aria-label="Bajar"
                                className="btn btn-ghost btn-sm"
                                onClick={() => move(index, index + 1)}
                            >
                                ↓
                            </button>
                            <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                disabled={questions.length >= FORM_LIMITS.questions}
                                onClick={() =>
                                    onChange([
                                        ...questions.slice(0, index + 1),
                                        { ...question, id: newId() },
                                        ...questions.slice(index + 1),
                                    ])
                                }
                            >
                                Duplicar
                            </button>
                            <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={questions.length <= 1}
                                onClick={() => onChange(questions.filter((_, i) => i !== index))}
                            >
                                Eliminar
                            </button>
                        </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
                        <input
                            className="input"
                            aria-label="Pregunta"
                            placeholder="Pregunta"
                            maxLength={FORM_LIMITS.questionLabel}
                            value={question.label}
                            onChange={(e) => patch(index, { label: e.target.value })}
                        />
                        <select
                            className="input"
                            aria-label="Tipo de respuesta"
                            value={question.type}
                            onChange={(e) =>
                                patch(index, {
                                    type: e.target.value as FormQuestion['type'],
                                    options:
                                        ['choice', 'multiple'].includes(e.target.value) && question.options.length < 2
                                            ? ['Opción 1', 'Opción 2']
                                            : question.options,
                                })
                            }
                        >
                            {QUESTION_TYPES.map((type) => (
                                <option key={type} value={type}>
                                    {TYPE_LABEL[type]}
                                </option>
                            ))}
                        </select>
                    </div>
                    <input
                        className="input"
                        aria-label="Descripción"
                        placeholder="Añadir una descripción (opcional)"
                        maxLength={FORM_LIMITS.questionDescription}
                        value={question.description ?? ''}
                        onChange={(e) => patch(index, { description: e.target.value || null })}
                    />
                    {question.type === 'choice' || question.type === 'multiple' ? (
                        <Field label="Opciones" help="Una por línea (mínimo 2).">
                            <textarea
                                className="input min-h-24 resize-y"
                                value={question.options.join('\n')}
                                onChange={(e) =>
                                    patch(index, { options: e.target.value.split('\n').slice(0, FORM_LIMITS.options) })
                                }
                            />
                        </Field>
                    ) : null}
                    <ToggleRow
                        label="Obligatorio"
                        help="El visitante debe responderla."
                        checked={question.required}
                        onChange={(required) => patch(index, { required })}
                    />
                </div>
            ))}
            {questions.length < FORM_LIMITS.questions ? (
                <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                        onChange([
                            ...questions,
                            { id: newId(), type: 'short', label: '', description: null, required: true, options: [] },
                        ])
                    }
                >
                    + Añadir pregunta ({questions.length}/{FORM_LIMITS.questions})
                </button>
            ) : null}
        </div>
    );
}

function Editor(props: {
    guildId: string;
    formId: string | null;
    initial: Draft;
    structure: GuildStructure;
}): React.JSX.Element {
    const navigate = useNavigate();
    const save = useSaveForm(props.guildId);
    const [draft, setDraft] = useState<Draft>(props.initial);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { config } = draft;
    const structure = props.structure;
    const isAppeal = draft.type === 'BAN_APPEAL';

    const update = (change: Partial<Draft>): void => {
        setDraft({ ...draft, ...change });
        setDirty(true);
        setError(null);
    };
    const setConfig = (change: Partial<FormConfig>): void => update({ config: { ...config, ...change } });
    const setAccess = (change: Partial<FormConfig['access']>): void =>
        setConfig({ access: { ...config.access, ...change } });
    const setAvailability = (change: Partial<FormConfig['availability']>): void =>
        setConfig({ availability: { ...config.availability, ...change } });
    const setPublication = (change: Partial<FormConfig['publication']>): void =>
        setConfig({ publication: { ...config.publication, ...change } });

    const submit = (event: React.FormEvent): void => {
        event.preventDefault();
        const parsed = formWriteSchema.safeParse(draft);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            setError(`${issue?.path.join('.') ?? ''}: ${issue?.message ?? 'datos inválidos'}`);
            return;
        }
        if (!parsed.data.config.publication.channelId) {
            setError('Elige un canal de envíos en la sección Publicación.');
            return;
        }
        save.mutate(
            { id: props.formId, body: parsed.data },
            {
                onSuccess: (saved) => {
                    setDirty(false);
                    if (props.formId === null) void navigate(`../${saved.id}`, { replace: true });
                },
            },
        );
    };

    return (
        <form onSubmit={submit} className="space-y-6 pb-24">
            <PageTitle
                title={props.formId === null ? 'Nuevo formulario' : draft.name || 'Formulario'}
                subtitle={
                    isAppeal
                        ? 'Apelación de baneo: los revisores aprueban o rechazan cada una.'
                        : 'Formulario público con enlace.'
                }
            />

            <Section title="Información">
                <Field label="Nombre">
                    <input
                        className="input"
                        maxLength={FORM_LIMITS.name}
                        value={draft.name}
                        onChange={(e) => update({ name: e.target.value })}
                        required
                    />
                </Field>
                <Field label="Descripción" help="Se muestra arriba del formulario (texto con saltos de línea).">
                    <textarea
                        className="input min-h-24 resize-y"
                        maxLength={FORM_LIMITS.description}
                        value={config.description}
                        onChange={(e) => setConfig({ description: e.target.value })}
                    />
                </Field>
            </Section>

            <Section title="Preguntas" help="Añade y reordena las preguntas que responderán los miembros.">
                <QuestionsEditor questions={config.questions} onChange={(questions) => setConfig({ questions })} />
            </Section>

            <Section
                title="Acceso"
                help={
                    isAppeal
                        ? 'Quien apela debe iniciar sesión con Discord y estar baneado.'
                        : 'Quién puede enviar el formulario.'
                }
            >
                {!isAppeal ? (
                    <>
                        <Field label="Quién puede enviarlo">
                            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Acceso">
                                {(
                                    [
                                        ['anyone', 'Cualquiera con el enlace', 'No hace falta iniciar sesión.'],
                                        [
                                            'members',
                                            'Solo miembros',
                                            'Solo los miembros de este servidor (con sesión de Discord).',
                                        ],
                                    ] as const
                                ).map(([mode, label, help]) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        role="radio"
                                        aria-checked={config.access.mode === mode}
                                        onClick={() => setAccess({ mode })}
                                        className={`rounded-lg border p-3 text-left transition-colors ${config.access.mode === mode ? 'border-brand bg-brand/10' : 'border-line/70 hover:border-brand-soft/50'}`}
                                    >
                                        <span className="block text-sm font-semibold text-white">{label}</span>
                                        <span className="mt-0.5 block text-xs text-muted">{help}</span>
                                    </button>
                                ))}
                            </div>
                        </Field>
                        <Field
                            label="Restricción por rol"
                            help="Restringe quién puede enviar según sus roles (exige sesión)."
                        >
                            <select
                                className="input mb-2 max-w-60"
                                value={config.access.roleMode}
                                onChange={(e) => setAccess({ roleMode: e.target.value as 'allow' | 'deny' })}
                            >
                                <option value="allow">Solo los roles seleccionados</option>
                                <option value="deny">Todos menos los seleccionados</option>
                            </select>
                            <ModuleField
                                field={field('roleIds', 'Roles', 'roles-multi')}
                                value={config.access.roleIds}
                                onChange={(value) => setAccess({ roleIds: value as string[] })}
                                structure={structure}
                            />
                        </Field>
                    </>
                ) : null}
                <ToggleRow
                    label="Un envío por usuario"
                    help="Cada usuario solo puede enviar el formulario una vez."
                    checked={config.access.oncePerUser}
                    onChange={(oncePerUser) => setAccess({ oncePerUser })}
                />
                <Field
                    label="Tiempo de espera entre envíos (minutos)"
                    help="Tiempo que un usuario debe esperar antes de volver a enviar. 0 = sin espera."
                >
                    <input
                        type="number"
                        className="input max-w-40"
                        min={0}
                        max={525600}
                        value={Math.round(config.access.cooldownSeconds / 60)}
                        onChange={(e) => setAccess({ cooldownSeconds: Math.max(0, Number(e.target.value)) * 60 })}
                    />
                </Field>
            </Section>

            <Section title="Disponibilidad" help="Las horas se muestran en UTC.">
                <ToggleRow
                    label="Abierto ahora"
                    help="Interruptor manual. Cerrado, no acepta respuestas."
                    checked={config.availability.open}
                    onChange={(open) => setAvailability({ open })}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Fecha de inicio" help="Abrir a partir de esta fecha y hora.">
                        <input
                            type="datetime-local"
                            className="input"
                            value={toInput(config.availability.opensAt)}
                            onChange={(e) => setAvailability({ opensAt: fromInput(e.target.value) })}
                        />
                    </Field>
                    <Field label="Fecha de fin" help="Cerrar automáticamente después de esta fecha y hora.">
                        <input
                            type="datetime-local"
                            className="input"
                            value={toInput(config.availability.closesAt)}
                            onChange={(e) => setAvailability({ closesAt: fromInput(e.target.value) })}
                        />
                    </Field>
                </div>
                <Field
                    label="Límite de respuestas"
                    help="Cerrar el formulario al alcanzar esta cantidad. Vacío = sin límite."
                >
                    <input
                        type="number"
                        className="input max-w-40"
                        min={1}
                        value={config.availability.maxResponses ?? ''}
                        onChange={(e) =>
                            setAvailability({ maxResponses: e.target.value ? Number(e.target.value) : null })
                        }
                    />
                </Field>
                <Field label="Mensaje de cierre" help="Se muestra cuando está cerrado. Vacío = mensaje por defecto.">
                    <textarea
                        className="input min-h-20 resize-y"
                        maxLength={FORM_LIMITS.closedMessage}
                        value={config.availability.closedMessage}
                        onChange={(e) => setAvailability({ closedMessage: e.target.value })}
                    />
                </Field>
            </Section>

            <Section title="Publicación" help="Dónde y cómo se publican las respuestas en Discord.">
                <ModuleField
                    field={field('channelId', 'Canal de envíos', 'channel', {
                        help: 'Dónde se publican las respuestas enviadas.',
                    })}
                    value={config.publication.channelId ?? null}
                    onChange={(value) => setPublication({ channelId: (value as string | null) || null })}
                    structure={structure}
                />
                <ModuleField
                    field={field('mentionRoleIds', 'Mencionar roles al enviar', 'roles-multi', {
                        help: `Hasta ${FORM_LIMITS.roles} roles.`,
                    })}
                    value={config.publication.mentionRoleIds}
                    onChange={(value) => setPublication({ mentionRoleIds: value as string[] })}
                    structure={structure}
                />
                <Field
                    label="Reacciones al enviar"
                    help={`Hasta ${FORM_LIMITS.reactions}, separadas por espacios (p. ej. ✅ ❌).`}
                >
                    <input
                        className="input"
                        value={config.publication.reactions.join(' ')}
                        onChange={(e) =>
                            setPublication({
                                reactions: e.target.value.split(/\s+/).filter(Boolean).slice(0, FORM_LIMITS.reactions),
                            })
                        }
                    />
                </Field>
                <ToggleRow
                    label="Hilo en cada respuesta"
                    help="Abre un hilo en cada mensaje para comentarla. Requiere el permiso Crear hilos públicos."
                    checked={config.publication.thread}
                    onChange={(thread) => setPublication({ thread })}
                />
                {!isAppeal ? (
                    <ToggleRow
                        label="Envíos anónimos"
                        help="Oculta la identidad del autor en el mensaje publicado."
                        checked={config.publication.anonymous}
                        onChange={(anonymous) => setPublication({ anonymous })}
                    />
                ) : null}
            </Section>

            <Section title="Permisos" help="Roles que gestionan este formulario en Discord.">
                <ModuleField
                    field={field(
                        'managerRoleIds',
                        isAppeal ? 'Revisores de apelaciones' : 'Gestores de envíos',
                        'roles-multi',
                        {
                            help: isAppeal
                                ? 'Pueden aprobar o rechazar apelaciones (además de quien tenga Banear miembros).'
                                : 'Reservado para futuras funciones de gestión.',
                        },
                    )}
                    value={config.permissions.managerRoleIds}
                    onChange={(value) =>
                        setConfig({ permissions: { ...config.permissions, managerRoleIds: value as string[] } })
                    }
                    structure={structure}
                />
                <p className="text-xs text-muted">
                    Las respuestas se ven y exportan desde el dashboard solo con permiso de Gestionar servidor.
                </p>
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
                            {save.isPending ? 'Guardando…' : 'Guardar'}
                        </PrimaryButton>
                    </div>
                </div>
            </div>
        </form>
    );
}

export function FormEditor(): React.JSX.Element {
    const { guildId = '', formId: rawId = 'new' } = useParams();
    const [search] = useSearchParams();
    const forms = useForms(guildId);
    const overview = useOverview(guildId);

    if (forms.isPending || overview.isPending) return <Spinner />;
    if (forms.error || overview.error) {
        return (
            <ErrorBox
                error={forms.error ?? overview.error}
                retry={() => {
                    void forms.refetch();
                    void overview.refetch();
                }}
            />
        );
    }

    const id = rawId === 'new' ? null : rawId;
    const existing = id === null ? null : forms.data.forms.find((form) => form.id === id);
    if (id !== null && !existing) return <ErrorBox error={new Error('El formulario no existe')} />;

    const type: FormType = existing ? existing.type : search.get('type') === 'BAN_APPEAL' ? 'BAN_APPEAL' : 'FORM';
    const initial: Draft = existing
        ? { type: existing.type, name: existing.name, config: existing.config }
        : { type, name: '', config: defaultFormConfig(type) };

    return <Editor key={rawId} guildId={guildId} formId={id} initial={initial} structure={overview.data.structure} />;
}
