import { Link } from 'react-router-dom';
import { useGuilds, usePublicMeta, useSession } from '../../api/queries';
import { SiteHeader } from '../../components/SiteHeader';
import { Card, ErrorBox, GuildAvatar, Page, PageTitle, Spinner } from '../../components/ui';
import { guildIconUrl, inviteUrlFor } from '../../discord';

export function GuildListPage(): React.JSX.Element {
    const guilds = useGuilds();
    const meta = usePublicMeta();
    const session = useSession();
    const name = session.data?.user.globalName ?? session.data?.user.username;

    return (
        <div className="min-h-screen">
            <SiteHeader />
            <Page wide>
                <div className="page-enter">
                    <p className="mb-1 font-mono text-xs uppercase tracking-[0.12em] text-accent">
                        {name ? `Hola, ${name}` : 'Bienvenido'}
                    </p>
                    <PageTitle
                        title="Elige un servidor"
                        subtitle="Solo aparecen los servidores donde tienes Gestionar servidor."
                    />
                </div>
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
                                        <Card className="card-link flex h-full flex-col gap-4">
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
