import { Link, useParams } from 'react-router-dom';
import { useDeleteTicketPanel, useOverview, usePublishTicketPanel, useTicketPanels } from '../../api/queries';
import { Badge, Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

export function TicketPanelsPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const panels = useTicketPanels(guildId);
    const overview = useOverview(guildId);
    const publish = usePublishTicketPanel(guildId);
    const remove = useDeleteTicketPanel(guildId);

    if (panels.isPending) return <Spinner />;
    if (panels.error) return <ErrorBox error={panels.error} retry={() => void panels.refetch()} />;

    const channelName = (id: string): string =>
        overview.data?.structure.channels.find((channel) => channel.id === id)?.name ?? id;
    const { panels: list, limit } = panels.data;

    return (
        <div>
            <PageTitle
                title="Tickets"
                subtitle="Paneles de soporte: cada uno con su mensaje, botones, formulario y reglas."
                actions={
                    list.length < limit ? (
                        <Link to="new" className="btn btn-primary">
                            Nuevo panel
                        </Link>
                    ) : null
                }
            />
            {list.length === 0 ? (
                <Card className="text-center">
                    <p className="font-semibold text-white">Aún no tienes paneles</p>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted">
                        Crea un panel, publícalo en un canal y tus miembros podrán abrir tickets con un botón.
                    </p>
                    <Link to="new" className="btn btn-primary mt-4">
                        Crear el primer panel
                    </Link>
                </Card>
            ) : (
                <ul className="grid gap-4 lg:grid-cols-2">
                    {list.map((panel) => (
                        <li key={panel.id}>
                            <Card className="flex h-full flex-col gap-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-white">{panel.name}</p>
                                        <p className="text-sm text-muted">#{channelName(panel.channelId)}</p>
                                    </div>
                                    {panel.publishRequestedAt ? (
                                        <Badge tone="off">Publicando…</Badge>
                                    ) : panel.publishedAt ? (
                                        <Badge tone="on">Publicado</Badge>
                                    ) : (
                                        <Badge tone="off">Sin publicar</Badge>
                                    )}
                                </div>
                                <p className="text-sm text-muted">
                                    {panel.openTickets}{' '}
                                    {panel.openTickets === 1 ? 'ticket abierto' : 'tickets abiertos'}
                                </p>
                                {panel.publishError ? (
                                    <p className="rounded-lg bg-red/10 px-3 py-2 text-sm text-red" role="alert">
                                        No se pudo publicar: {panel.publishError}
                                    </p>
                                ) : null}
                                <div className="mt-auto flex flex-wrap gap-2">
                                    <Link to={String(panel.id)} className="btn btn-ghost btn-sm">
                                        Editar
                                    </Link>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        disabled={publish.isPending || panel.publishRequestedAt !== null}
                                        onClick={() => publish.mutate(panel.id)}
                                    >
                                        {panel.publishedAt ? 'Volver a publicar' : 'Publicar'}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        disabled={remove.isPending}
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    `¿Eliminar el panel "${panel.name}"? El mensaje publicado dejará de funcionar.`,
                                                )
                                            ) {
                                                remove.mutate(panel.id);
                                            }
                                        }}
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
            {publish.error ? (
                <div className="mt-4">
                    <ErrorBox error={publish.error} />
                </div>
            ) : null}
            {remove.error ? (
                <div className="mt-4">
                    <ErrorBox error={remove.error} />
                </div>
            ) : null}
            <p className="mt-6 text-xs text-muted">
                El bot publica el panel unos segundos después de pulsar Publicar. Necesita permiso para ver y escribir
                en el canal.
            </p>
        </div>
    );
}
