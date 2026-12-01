import { Link, useParams } from 'react-router-dom';
import { useDeleteRoleMenu, useOverview, usePublishRoleMenu, useRoleMenus } from '../../api/queries';
import { Badge, Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

export function RoleMenusPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const menus = useRoleMenus(guildId);
    const overview = useOverview(guildId);
    const publish = usePublishRoleMenu(guildId);
    const remove = useDeleteRoleMenu(guildId);

    if (menus.isPending) return <Spinner />;
    if (menus.error) return <ErrorBox error={menus.error} retry={() => void menus.refetch()} />;
    const channelName = (id: string): string =>
        overview.data?.structure.channels.find((channel) => channel.id === id)?.name ?? id;
    const { menus: list, limit } = menus.data;

    return (
        <div>
            <PageTitle
                title="Menús de roles"
                subtitle="Mensajes con un desplegable o botones para que los miembros elijan sus propios roles."
                actions={
                    list.length < limit ? (
                        <Link to="new" className="btn btn-primary">
                            Nuevo menú
                        </Link>
                    ) : null
                }
            />
            {list.length === 0 ? (
                <Card className="text-center">
                    <p className="font-semibold text-white">Aún no tienes menús</p>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted">
                        Crea uno, publícalo en un canal y tus miembros podrán elegir roles sin pedírselos al staff.
                    </p>
                    <Link to="new" className="btn btn-primary mt-4">
                        Crear el primer menú
                    </Link>
                </Card>
            ) : (
                <ul className="grid gap-4 lg:grid-cols-2">
                    {list.map((menu) => (
                        <li key={menu.id}>
                            <Card className="flex h-full flex-col gap-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-white">{menu.name}</p>
                                        <p className="text-sm text-muted">
                                            #{channelName(menu.channelId)} ·{' '}
                                            {menu.config
                                                ? `${menu.config.items.length} roles · ${menu.config.mode === 'dropdown' ? 'desplegable' : 'botones'}`
                                                : 'configuración inválida'}
                                        </p>
                                    </div>
                                    {menu.publishRequestedAt ? (
                                        <Badge tone="off">Publicando…</Badge>
                                    ) : menu.publishedAt ? (
                                        <Badge tone="on">Publicado</Badge>
                                    ) : (
                                        <Badge tone="off">Sin publicar</Badge>
                                    )}
                                </div>
                                {menu.publishError ? (
                                    <p className="rounded-lg bg-red/10 px-3 py-2 text-sm text-red" role="alert">
                                        No se pudo publicar: {menu.publishError}
                                    </p>
                                ) : null}
                                <div className="mt-auto flex flex-wrap gap-2">
                                    <Link to={String(menu.id)} className="btn btn-ghost btn-sm">
                                        Editar
                                    </Link>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        disabled={publish.isPending || menu.publishRequestedAt !== null || !menu.config}
                                        onClick={() => publish.mutate(menu.id)}
                                    >
                                        {menu.publishedAt ? 'Volver a publicar' : 'Publicar'}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        disabled={remove.isPending}
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    `¿Eliminar el menú "${menu.name}"? El mensaje publicado dejará de funcionar.`,
                                                )
                                            )
                                                remove.mutate(menu.id);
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
        </div>
    );
}
