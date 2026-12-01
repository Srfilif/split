import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useDeleteFormSubmission, useFormSubmissions } from '../../api/queries';
import { Badge, Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

const STATUS_LABEL = { PENDING: 'Pendiente', APPROVED: 'Aprobada', REJECTED: 'Rechazada' } as const;
const PAGE_SIZE = 25;

export function SubmissionsPage(): React.JSX.Element {
    const { guildId = '', formId = '' } = useParams();
    const [page, setPage] = useState(1);
    const submissions = useFormSubmissions(guildId, formId, page);
    const remove = useDeleteFormSubmission(guildId, formId);

    if (submissions.isPending) return <Spinner />;
    if (submissions.error) return <ErrorBox error={submissions.error} retry={() => void submissions.refetch()} />;
    const { submissions: rows, total } = submissions.data;
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    return (
        <div>
            <PageTitle
                title="Respuestas"
                subtitle={`${total} ${total === 1 ? 'respuesta' : 'respuestas'}`}
                actions={
                    <a className="btn btn-ghost" href={api.exportFormUrl(guildId, formId)} download>
                        Exportar CSV
                    </a>
                }
            />
            {rows.length === 0 ? (
                <Card>
                    <p className="text-sm text-muted">Todavía no hay respuestas.</p>
                </Card>
            ) : (
                <ul className="space-y-4">
                    {rows.map((row) => (
                        <li key={row.id}>
                            <Card className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-sm">
                                        <span className="font-semibold text-white">#{row.id}</span>
                                        <span className="ml-2 text-muted">
                                            {row.username ?? 'Anónimo'} ·{' '}
                                            {new Date(row.createdAt).toLocaleString('es-ES')}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {row.status ? (
                                            <Badge tone={row.status === 'APPROVED' ? 'on' : 'off'}>
                                                {STATUS_LABEL[row.status]}
                                            </Badge>
                                        ) : null}
                                        {!row.posted ? (
                                            <Badge tone="off">
                                                {row.postError ? 'Error al publicar' : 'Publicando…'}
                                            </Badge>
                                        ) : null}
                                        <button
                                            type="button"
                                            className="btn btn-danger btn-sm"
                                            disabled={remove.isPending}
                                            onClick={() => {
                                                if (window.confirm(`¿Eliminar la respuesta #${row.id}?`))
                                                    remove.mutate(row.id);
                                            }}
                                        >
                                            Eliminar
                                        </button>
                                    </div>
                                </div>
                                {row.postError ? <p className="text-xs text-red">{row.postError}</p> : null}
                                <dl className="space-y-2">
                                    {row.answers.map((answer, index) => (
                                        <div key={index}>
                                            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                                                {answer.label}
                                            </dt>
                                            <dd className="whitespace-pre-wrap text-sm text-zinc-200">
                                                {answer.value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
            {pages > 1 ? (
                <div className="mt-6 flex items-center justify-center gap-3">
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={page <= 1}
                        onClick={() => setPage(page - 1)}
                    >
                        Anterior
                    </button>
                    <span className="text-sm text-muted">
                        {page} / {pages}
                    </span>
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={page >= pages}
                        onClick={() => setPage(page + 1)}
                    >
                        Siguiente
                    </button>
                </div>
            ) : null}
            {remove.error ? (
                <div className="mt-4">
                    <ErrorBox error={remove.error} />
                </div>
            ) : null}
        </div>
    );
}
