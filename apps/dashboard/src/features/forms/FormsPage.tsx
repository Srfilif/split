import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDeleteForm, useForms } from '../../api/queries';
import { Badge, Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

const TYPE_OPTIONS = [
    {
        type: 'FORM',
        title: 'Formulario',
        text: 'Las personas responden a tus preguntas y cada respuesta se publica en un canal.',
    },
    {
        type: 'BAN_APPEAL',
        title: 'Apelación de baneo',
        text: 'Los miembros baneados piden que se les desbanee y los revisores aprueban o rechazan cada apelación.',
    },
] as const;

const STATE_LABEL = { open: 'Abierto', closed: 'Cerrado', scheduled: 'Programado', full: 'Lleno' } as const;

export function FormsPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const forms = useForms(guildId);
    const remove = useDeleteForm(guildId);
    const [copied, setCopied] = useState<string | null>(null);

    if (forms.isPending) return <Spinner />;
    if (forms.error) return <ErrorBox error={forms.error} retry={() => void forms.refetch()} />;
    const { forms: list, limit } = forms.data;

    const copy = (id: string): void => {
        void navigator.clipboard?.writeText(`${window.location.origin}/f/${id}`).then(() => {
            setCopied(id);
            setTimeout(() => setCopied(null), 2000);
        });
    };

    return (
        <div>
            <PageTitle
                title="Formularios"
                subtitle="Formularios públicos con enlace: las respuestas llegan a un canal de Discord."
            />

            {list.length < limit ? (
                <div className="mb-8 grid gap-4 sm:grid-cols-2">
                    {TYPE_OPTIONS.map((option) => (
                        <Link
                            key={option.type}
                            to={`new?type=${option.type}`}
                            className="card transition-colors hover:border-brand-soft/50"
                        >
                            <p className="font-semibold text-white">Nuevo: {option.title}</p>
                            <p className="mt-1 text-sm text-muted">{option.text}</p>
                        </Link>
                    ))}
                </div>
            ) : null}

            {list.length === 0 ? (
                <Card>
                    <p className="text-sm text-muted">
                        Aún no tienes formularios. Crea uno con las opciones de arriba.
                    </p>
                </Card>
            ) : (
                <ul className="grid gap-4 lg:grid-cols-2">
                    {list.map((form) => {
                        const state = form.state;
                        return (
                            <li key={form.id}>
                                <Card className="flex h-full flex-col gap-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-white">{form.name}</p>
                                            <p className="text-sm text-muted">
                                                {form.type === 'BAN_APPEAL' ? 'Apelación de baneo' : 'Formulario'} ·{' '}
                                                {form.config.questions.length}{' '}
                                                {form.config.questions.length === 1 ? 'pregunta' : 'preguntas'}
                                            </p>
                                        </div>
                                        <Badge tone={state === 'open' ? 'on' : 'off'}>{STATE_LABEL[state]}</Badge>
                                    </div>
                                    <p className="text-sm text-muted">
                                        {form.submissions} {form.submissions === 1 ? 'respuesta' : 'respuestas'}
                                        {form.config.publication.channelId ? '' : ' · sin canal de envíos'}
                                    </p>
                                    <div className="mt-auto flex flex-wrap gap-2">
                                        <Link to={form.id} className="btn btn-ghost btn-sm">
                                            Editar
                                        </Link>
                                        <Link to={`${form.id}/submissions`} className="btn btn-ghost btn-sm">
                                            Respuestas
                                        </Link>
                                        <button
                                            type="button"
                                            className="btn btn-primary btn-sm"
                                            onClick={() => copy(form.id)}
                                        >
                                            {copied === form.id ? '¡Copiado!' : 'Copiar enlace'}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-danger btn-sm"
                                            disabled={remove.isPending}
                                            onClick={() => {
                                                if (
                                                    window.confirm(
                                                        `¿Eliminar "${form.name}" y todas sus respuestas? No se puede deshacer.`,
                                                    )
                                                )
                                                    remove.mutate(form.id);
                                            }}
                                        >
                                            Eliminar
                                        </button>
                                    </div>
                                </Card>
                            </li>
                        );
                    })}
                </ul>
            )}
            {remove.error ? (
                <div className="mt-4">
                    <ErrorBox error={remove.error} />
                </div>
            ) : null}
        </div>
    );
}
