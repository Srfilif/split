import { NavLink, Outlet, useParams } from 'react-router-dom';
import { useModules, useOverview } from '../../api/queries';
import { SiteHeader } from '../../components/SiteHeader';
import { ErrorBox, Page, Spinner } from '../../components/ui';
import { guildIconUrl } from '../../discord';

function navClass(active: boolean): string {
    return `block rounded-lg px-3 py-2 text-sm ${active ? 'bg-blurple/20 font-semibold text-white' : 'text-zinc-300 hover:bg-elevated'}`;
}

export function GuildLayout(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const overview = useOverview(guildId);
    const modules = useModules();

    if (overview.isPending) {
        return (
            <Page wide>
                <SiteHeader backTo="/guilds" backLabel="Servidores" />
                <Spinner />
            </Page>
        );
    }
    if (overview.error) {
        return (
            <Page wide>
                <SiteHeader backTo="/guilds" backLabel="Servidores" />
                <ErrorBox error={overview.error} retry={() => void overview.refetch()} />
            </Page>
        );
    }
    const guild = overview.data.guild;
    const icon = guildIconUrl(guild.id, guild.icon);

    return (
        <Page wide>
            <SiteHeader backTo="/guilds" backLabel="Servidores" />
            <div className="mb-6 flex items-center gap-4">
                {icon ? (
                    <img src={icon} alt="" className="h-12 w-12 rounded-full" />
                ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-line text-lg font-bold text-white">
                        {guild.name.slice(0, 1)}
                    </span>
                )}
                <div>
                    <h1 className="text-xl font-bold text-white">{guild.name}</h1>
                    {guild.memberCount !== null ? (
                        <p className="text-sm text-muted">{`${guild.memberCount} miembros`}</p>
                    ) : null}
                </div>
            </div>
            <div className="grid gap-6 md:grid-cols-[220px_1fr]">
                <nav className="flex flex-row gap-1 overflow-x-auto md:flex-col">
                    <NavLink to="." end className={({ isActive }) => navClass(isActive)}>
                        Resumen
                    </NavLink>
                    {(modules.data ?? []).map((module) => (
                        <NavLink
                            key={module.id}
                            to={`modules/${module.id}`}
                            className={({ isActive }) => navClass(isActive)}
                        >
                            {module.name}
                        </NavLink>
                    ))}
                    <NavLink to="reaction-roles" className={({ isActive }) => navClass(isActive)}>
                        Reaction roles
                    </NavLink>
                    <NavLink to="custom-commands" className={({ isActive }) => navClass(isActive)}>
                        Comandos personalizados
                    </NavLink>
                </nav>
                <div className="min-w-0">
                    <Outlet />
                </div>
            </div>
        </Page>
    );
}
