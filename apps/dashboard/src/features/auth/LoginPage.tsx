import { Navigate } from 'react-router-dom';
import { api, isUnauthorized } from '../../api/client';
import { useSession } from '../../api/queries';
import { ErrorBox, Page, PrimaryButton, Spinner } from '../../components/ui';

export function LoginPage(): React.JSX.Element {
    const session = useSession();

    if (session.isPending) {
        return (
            <Page>
                <Spinner label="Comprobando sesión…" />
            </Page>
        );
    }
    if (session.data) return <Navigate to="/guilds" replace />;
    if (session.error && !isUnauthorized(session.error)) {
        return (
            <Page>
                <ErrorBox error={session.error} retry={() => void session.refetch()} />
            </Page>
        );
    }
    return (
        <main
            className="flex min-h-screen items-center justify-center px-4"
            style={{ backgroundImage: 'var(--split-gradient-glow)' }}
        >
            <div className="w-full max-w-sm text-center">
                <img src="/brand/symbol.svg" alt="Split" className="mx-auto mb-6 h-16 w-16" />
                <h1 className="font-display text-3xl font-bold tracking-tight text-white">Split Dashboard</h1>
                <p className="mb-8 mt-2 text-muted">Configura tu servidor sin comandos.</p>
                <div className="card text-left">
                    <p className="mb-4 text-sm text-zinc-300">
                        Entra con Discord para ver los servidores que puedes gestionar.
                    </p>
                    <PrimaryButton
                        onClick={() => {
                            window.location.href = api.loginUrl();
                        }}
                    >
                        Entrar con Discord
                    </PrimaryButton>
                </div>
            </div>
        </main>
    );
}
