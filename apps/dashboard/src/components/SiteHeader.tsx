import { Link } from 'react-router-dom';
import { useLogout, useSession } from '../api/queries';
import { userAvatarUrl } from '../discord';

export function SiteHeader(props: { backTo?: string; backLabel?: string }): React.JSX.Element {
    const session = useSession();
    const logout = useLogout();
    const user = session.data?.user;

    return (
        <header className="mb-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
                {props.backTo ? (
                    <Link to={props.backTo} className="text-sm text-blurple hover:underline">
                        ← {props.backLabel ?? 'Volver'}
                    </Link>
                ) : null}
                <span className="text-lg font-bold text-white">Split</span>
            </div>
            <div className="flex items-center gap-3">
                {user ? (
                    <>
                        <img
                            src={userAvatarUrl(user.id, user.avatar, 32)}
                            alt=""
                            className="h-8 w-8 rounded-full"
                        />
                        <span className="hidden text-sm text-zinc-200 sm:inline">{user.globalName ?? user.username}</span>
                    </>
                ) : null}
                <button
                    type="button"
                    onClick={() => logout.mutate()}
                    disabled={logout.isPending}
                    className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-elevated disabled:opacity-50"
                >
                    Salir
                </button>
            </div>
        </header>
    );
}
