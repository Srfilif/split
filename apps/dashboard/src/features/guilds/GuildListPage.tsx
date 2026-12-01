import { Link } from 'react-router-dom';
import { useGuilds, usePublicMeta } from '../../api/queries';
import { SiteHeader } from '../../components/SiteHeader';
import { Card, ErrorBox, GuildAvatar, Page, PageTitle, Spinner } from '../../components/ui';
import { guildIconUrl, inviteUrlFor } from '../../discord';

export function GuildListPage(): React.JSX.Element {
    const guilds = useGuilds();
    const meta = usePublicMeta();

    return (
        <div className="min-h-screen">
            <SiteHeader />
            <Page wide>
                <PageTitle title="Mis servidores" subtitle="Solo aparecen donde tienes Gestionar servidor." />
                {guilds.isPending ? <Spinner /> : null}
                {guilds.error ? <ErrorBox error={guilds.error} retry={() => void guilds.refetch()} /> : null}
                {guilds.data ? (
                    guilds.data.length === 0 ? (
                        <Card>
                            <p className="text-sm text-muted">No gestionas ningún servidor todavía.</p>
                        </Card>
                    ) : (
                        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {guilds.data.map((guild) => {
                                const invite = inviteUrlFor(meta.data?.inviteUrl ?? null, guild.id);
                                return (
                                    <li key={guild.id}>
                                        <Card className="flex h-full flex-col gap-4 transition-colors hover:border-brand-soft/50">
                                            <div className="flex items-center gap-3">
                                                <GuildAvatar
                                                    name={guild.name}
                                                    src={guildIconUrl(guild.id, guild.icon)}
                                                    size="lg"
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate font-semibold text-white">{guild.name}</p>
                                                    <p className="text-xs text-muted">
                                                        {guild.owner ? 'Propietario' : 'Staff'}
                                                    </p>
                                                </div>
                                            </div>
                                            {guild.botIn ? (
                                                <Link to={`/guilds/${guild.id}`} className="btn btn-primary mt-auto">
                                                    Configurar
                                                </Link>
                                            ) : invite ? (
                                                <a
                                                    href={invite}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="btn btn-ghost mt-auto"
                                                >
                                                    Añadir bot
                                                </a>
                                            ) : (
                                                <span className="mt-auto text-xs text-muted">Bot fuera</span>
                                            )}
                                        </Card>
                                    </li>
                                );
                            })}
                        </ul>
                    )
                ) : null}
            </Page>
        </div>
    );
}
