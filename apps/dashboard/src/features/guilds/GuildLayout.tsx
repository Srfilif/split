import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { useModules, useOverview } from '../../api/queries';
import { Icon, moduleIcon } from '../../components/Icon';
import { Brand, SiteHeader, UserMenu } from '../../components/SiteHeader';
import { ErrorBox, GuildAvatar, Spinner } from '../../components/ui';
import { guildIconUrl } from '../../discord';

function navClass(active: boolean): string {
    return `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
        active
            ? 'bg-brand/15 font-semibold text-white shadow-[inset_2px_0_0_0_var(--color-brand)]'
            : 'text-muted hover:bg-elevated hover:text-white'
    }`;
}

function NavItem(props: {
    to: string;
    icon: string;
    end?: boolean;
    children: string;
    onClick: () => void;
}): React.JSX.Element {
    return (
        <NavLink to={props.to} end={props.end} onClick={props.onClick} className={({ isActive }) => navClass(isActive)}>
            <Icon name={props.icon} />
            {props.children}
        </NavLink>
    );
}

export function GuildLayout(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const overview = useOverview(guildId);
    const modules = useModules();
    const [open, setOpen] = useState(false);
    const location = useLocation();
    const close = (): void => setOpen(false);

    if (overview.isPending || overview.error) {
        return (
            <div className="min-h-screen">
                <SiteHeader />
                <div className="mx-auto max-w-4xl px-4 py-6">
                    {overview.error ? (
                        <ErrorBox error={overview.error} retry={() => void overview.refetch()} />
                    ) : (
                        <Spinner />
                    )}
                </div>
            </div>
        );
    }
    const guild = overview.data.guild;

    return (
        <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
            <aside className={`${open ? 'fixed inset-0 z-30 flex' : 'hidden'} lg:sticky lg:top-0 lg:flex lg:h-screen`}>
                <div className="flex w-72 max-w-full flex-col gap-4 overflow-y-auto border-r border-line/60 bg-surface p-4 lg:w-full">
                    <Brand />
                    <Link
                        to="/guilds"
                        className="flex items-center gap-3 rounded-xl border border-line/70 bg-bg p-2.5 hover:border-brand-soft/50"
                    >
                        <GuildAvatar name={guild.name} src={guildIconUrl(guild.id, guild.icon)} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-white">{guild.name}</span>
                            <span className="block text-xs text-muted">
                                {guild.memberCount !== null ? `${guild.memberCount} miembros` : 'Cambiar servidor'}
                            </span>
                        </span>
                    </Link>
                    <nav className="flex flex-col gap-0.5" aria-label="Módulos">
                        <NavItem to="." end icon="dashboard" onClick={close}>
                            Resumen
                        </NavItem>
                        <p className="mt-4 px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted/70">
                            Módulos
                        </p>
                        {(modules.data ?? []).map((module) => (
                            <NavItem
                                key={module.id}
                                to={module.id === 'tickets' ? 'tickets' : `modules/${module.id}`}
                                icon={moduleIcon(module.id)}
                                onClick={close}
                            >
                                {module.name}
                            </NavItem>
                        ))}
                        <p className="mt-4 px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted/70">
                            Personalización
                        </p>
                        <NavItem to="auto-roles" icon="reactionroles" onClick={close}>
                            Autoroles
                        </NavItem>
                        <NavItem to="role-menus" icon="customcommands" onClick={close}>
                            Menús de roles
                        </NavItem>
                        <NavItem to="verification" icon="antiraid" onClick={close}>
                            Verificación
                        </NavItem>
                        <NavItem to="forms" icon="polls" onClick={close}>
                            Formularios
                        </NavItem>
                        <NavItem to="reaction-roles" icon="reactionroles" onClick={close}>
                            Reaction roles
                        </NavItem>
                        <NavItem to="custom-commands" icon="customcommands" onClick={close}>
                            Comandos personalizados
                        </NavItem>
                    </nav>
                </div>
                {open ? (
                    <button
                        type="button"
                        aria-label="Cerrar menú"
                        onClick={close}
                        className="flex-1 bg-black/60 lg:hidden"
                    />
                ) : null}
            </aside>
            <div className="min-w-0">
                <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line/60 bg-bg/80 px-4 backdrop-blur sm:px-8">
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className="btn btn-ghost btn-sm lg:hidden"
                        aria-label="Abrir menú"
                    >
                        Menú
                    </button>
                    <span className="hidden lg:block" />
                    <UserMenu />
                </header>
                <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
                    <div key={location.pathname} className="page-enter">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
