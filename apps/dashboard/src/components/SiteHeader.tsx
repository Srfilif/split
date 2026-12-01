import { Link } from 'react-router-dom';
import { useLogout, useSession } from '../api/queries';
import { userAvatarUrl } from '../discord';

export function Brand(): React.JSX.Element {
    return (
        <Link to="/guilds" className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <img src="/brand/symbol.svg" alt="" className="h-7 w-7" />
            Split
        </Link>
    );
}

export function UserMenu(): React.JSX.Element {
    const session = useSession();
    const logout = useLogout();
    const user = session.data?.user;

    return (
        <div className="flex items-center gap-3">
            {user ? (
                <>
                    <img src={userAvatarUrl(user.id, user.avatar, 32)} alt="" className="h-8 w-8 rounded-full" />
                    <span className="hidden text-sm text-zinc-200 sm:inline">{user.globalName ?? user.username}</span>
                </>
            ) : null}
            <button
                type="button"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className="btn btn-ghost btn-sm"
            >
                Salir
            </button>
        </div>
    );
}

/** Barra superior simple (login y lista de servidores). */
export function SiteHeader(): React.JSX.Element {
    return (
        <header className="sticky top-0 z-10 border-b border-line/60 bg-bg/80 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-8">
                <Brand />
                <UserMenu />
            </div>
        </header>
    );
}
