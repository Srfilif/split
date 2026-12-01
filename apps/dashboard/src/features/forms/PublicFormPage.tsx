import { useState } from 'react';
import { useParams } from 'react-router-dom';
import type { PublicForm } from '@split/contracts';
import { ApiError, api } from '../../api/client';
import { usePublicForm, useSubmitPublicForm } from '../../api/queries';
import { GuildAvatar, Spinner } from '../../components/ui';
import { guildIconUrl, userAvatarUrl } from '../../discord';

type Answers = Record<string, string | string[]>;

function errorMessage(error: unknown): { message: string; fields: Record<string, string> } {
    if (!(error instanceof ApiError))
        return { message: 'No se pudo enviar el formulario. Inténtalo de nuevo.', fields: {} };
    const details = error.details as { errors?: Array<{ questionId: string; message: string }> } | undefined;
    const fields: Record<string, string> = {};
    for (const item of details?.errors ?? []) fields[item.questionId] = item.message;
    return { message: error.message, fields };
}

function Shell(props: { children: React.ReactNode }): React.JSX.Element {
    return (
        <main
            className="flex min-h-screen justify-center px-4 py-10"
            style={{ backgroundImage: 'var(--split-gradient-glow)' }}
        >
            <div className="w-full max-w-xl">
                {props.children}
                <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted">
                    <img src="/brand/symbol.svg" alt="" className="h-4 w-4" /> Creado con Split
                </p>
            </div>
        </main>
    );
}

function Notice(props: { title: string; text: string }): React.JSX.Element {
    return (
        <div className="card text-center">
            <h1 className="font-display text-xl font-bold text-white">{props.title}</h1>
            <p className="mt-2 text-sm text-muted">{props.text}</p>
        </div>
    );
}

function Question(props: {
    form: PublicForm['questions'][number];
    value: string | string[] | undefined;
    error?: string;
    onChange: (value: string | string[]) => void;
}): React.JSX.Element {
    const { form: question, value } = props;
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-white">
                {question.label}
                {question.required ? <span className="ml-1 text-red">*</span> : null}
            </legend>
            {question.description ? <p className="text-xs text-muted">{question.description}</p> : null}
            {question.type === 'short' ? (
                <input
                    className="input"
                    maxLength={500}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => props.onChange(e.target.value)}
                    aria-label={question.label}
                />
            ) : null}
            {question.type === 'paragraph' ? (
                <textarea
                    className="input min-h-28 resize-y"
                    maxLength={4000}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => props.onChange(e.target.value)}
                    aria-label={question.label}
                />
            ) : null}
            {question.type === 'choice' ? (
                <div className="space-y-1.5">
                    {question.options.map((option) => (
                        <label key={option} className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
                            <input
                                type="radio"
                                name={question.id}
                                className="accent-brand"
                                checked={value === option}
                                onChange={() => props.onChange(option)}
                            />
                            {option}
                        </label>
                    ))}
                </div>
            ) : null}
            {question.type === 'multiple' ? (
                <div className="space-y-1.5">
                    {question.options.map((option) => {
                        const picked = Array.isArray(value) ? value : [];
                        return (
                            <label
                                key={option}
                                className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200"
                            >
                                <input
                                    type="checkbox"
                                    className="accent-brand"
                                    checked={picked.includes(option)}
                                    onChange={(e) =>
                                        props.onChange(
                                            e.target.checked
                                                ? [...picked, option]
                                                : picked.filter((item) => item !== option),
                                        )
                                    }
                                />
                                {option}
                            </label>
                        );
                    })}
                </div>
            ) : null}
            {props.error ? (
                <p className="text-xs text-red" role="alert">
                    {props.error}
                </p>
            ) : null}
        </fieldset>
    );
}

function FormBody(props: { id: string; form: PublicForm }): React.JSX.Element {
    const { form } = props;
    const submit = useSubmitPublicForm(props.id);
    const [answers, setAnswers] = useState<Answers>({});
    const [website, setWebsite] = useState('');
    const issues = submit.error ? errorMessage(submit.error) : null;
    const returnTo = `/f/${props.id}`;

    if (submit.isSuccess) {
        return (
            <Notice
                title="¡Respuesta enviada!"
                text={
                    form.type === 'BAN_APPEAL'
                        ? 'Tu apelación será revisada por el equipo del servidor. Te avisaremos por mensaje directo.'
                        : 'Gracias por responder. El equipo del servidor recibirá tus respuestas.'
                }
            />
        );
    }
    if (form.state !== 'open') {
        const text =
            form.state === 'scheduled'
                ? 'Este formulario todavía no está abierto.'
                : form.state === 'full'
                  ? 'Este formulario alcanzó su límite de respuestas.'
                  : form.closedMessage;
        return <Notice title={form.name} text={text} />;
    }
    const needsLogin = form.requiresLogin && !form.viewer;

    return (
        <form
            className="card space-y-6"
            onSubmit={(event) => {
                event.preventDefault();
                submit.mutate({ answers, website });
            }}
        >
            <header className="flex items-center gap-3">
                <GuildAvatar name={form.guild.name} src={guildIconUrl(form.guild.id, form.guild.icon)} size="lg" />
                <div className="min-w-0">
                    <h1 className="font-display text-xl font-bold leading-tight text-white">{form.name}</h1>
                    <p className="text-sm text-muted">{form.guild.name}</p>
                </div>
            </header>
            {form.description ? <p className="whitespace-pre-wrap text-sm text-zinc-300">{form.description}</p> : null}

            {form.requiresLogin ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-bg px-3 py-2 text-sm">
                    {form.viewer ? (
                        <span className="flex items-center gap-2 text-zinc-200">
                            <img
                                src={userAvatarUrl(form.viewer.id, form.viewer.avatar, 32)}
                                alt=""
                                className="h-6 w-6 rounded-full"
                            />
                            {form.viewer.username}
                        </span>
                    ) : (
                        <span className="text-muted">Este formulario requiere iniciar sesión con Discord.</span>
                    )}
                    {!form.viewer ? (
                        <a className="btn btn-primary btn-sm" href={api.loginUrl(returnTo)}>
                            Entrar con Discord
                        </a>
                    ) : null}
                </div>
            ) : null}
            {form.anonymous ? (
                <p className="text-xs text-muted">Tus respuestas se publicarán de forma anónima.</p>
            ) : null}

            {/* Señuelo anti-bots: invisible para personas. */}
            <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
                name="website"
            />

            {form.questions.map((question) => (
                <Question
                    key={question.id}
                    form={question}
                    value={answers[question.id]}
                    error={issues?.fields[question.id]}
                    onChange={(value) => setAnswers({ ...answers, [question.id]: value })}
                />
            ))}

            {issues && Object.keys(issues.fields).length === 0 ? (
                <p className="text-sm text-red" role="alert">
                    {issues.message}
                </p>
            ) : null}
            <button type="submit" className="btn btn-primary w-full" disabled={submit.isPending || needsLogin}>
                {submit.isPending ? 'Enviando…' : needsLogin ? 'Inicia sesión para enviar' : 'Enviar'}
            </button>
        </form>
    );
}

export function PublicFormPage(): React.JSX.Element {
    const { formId = '' } = useParams();
    const form = usePublicForm(formId);

    return (
        <Shell>
            {form.isPending ? <Spinner /> : null}
            {form.error ? (
                <Notice
                    title="Formulario no disponible"
                    text={
                        form.error instanceof ApiError && form.error.code === 'NOT_FOUND'
                            ? 'Este formulario no existe o fue eliminado.'
                            : 'No se pudo cargar el formulario.'
                    }
                />
            ) : null}
            {form.data ? <FormBody id={formId} form={form.data} /> : null}
        </Shell>
    );
}
