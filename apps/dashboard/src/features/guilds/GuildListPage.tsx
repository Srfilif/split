import { Link } from 'react-router-dom';
import { useGuilds, usePublicMeta } from '../../api/queries';
import { SiteHeader } from '../../components/SiteHeader';
import { Card, ErrorBox, Page, PageTitle, Spinner } from '../../components/ui';
import { guildIconUrl, inviteUrlFor } from '../../discord';

export function GuildListPage(): React.JSX.Element {
    const guilds = useGuilds();
    const meta = usePublicMeta();

    return (
        <Page>
            <SiteHeader />
            <PageTitle title="Mis servidores" subtitle="Solo aparecen donde tienes Gestionar servidor." />
            {guilds.isPending ? <Spinner /> : null}
            {guilds.error ? <ErrorBox error={guilds.error} retry={() => void guilds.refetch()} /> : null}
            {guilds.data ? (
                guilds.data.length === 0 ? (
                    <Card>
                        <p className="text-sm text-muted">No gestionas ningún servidor todavía.</p>
                    </Card>
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {guilds.data.map((guild) => {
                            const icon = guildIconUrl(guild.id, guild.icon);
                            const invite = inviteUrlFor(meta.data?.inviteUrl ?? null, guild.id);
                            return (
                                <li key={guild.id}>
                                    <Card className="flex items-center gap-4">
                                        {icon ? (
                                            <img src={icon} alt="" className="h-12 w-12 rounded-full" />
                                        ) : (
                                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-line text-lg font-bold text-white">
                                                {guild.name.slice(0, 1)}
                                            </span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-semibold text-white">{guild.name}</p>
                                            <p className="text-xs text-muted">
                                                {guild.owner ? 'Propietario' : 'Staff'}
                                            </p>
                                        </div>
                                        {guild.botIn ? (
                                            <Link
                                                to={`/guilds/${guild.id}`}
                                                className="shrink-0 rounded-lg bg-blurple px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110"
                                            >
                                                Configurar
                                            </Link>
                                        ) : invite ? (
                                            <a
                                                href={invite}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface"
                                            >
                                                Añadir bot
                                            </a>
                                        ) : (
                                            <span className="shrink-0 text-xs text-muted">Bot fuera</span>
                                        )}
                                    </Card>
                                </li>
                            );
                        })}
                    </ul>
                )
            ) : null}
        </Page>
    );
}
