import { Navigate } from 'react-router-dom';
import { api, isUnauthorized } from '../../api/client';
import { useSession } from '../../api/queries';
import { Card, ErrorBox, Page, PrimaryButton, Spinner } from '../../components/ui';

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
        <Page>
            <div className="mx-auto mt-16 max-w-md text-center">
                <h1 className="text-3xl font-bold text-white">Split Dashboard</h1>
                <p className="mb-6 mt-2 text-muted">Configura tu servidor sin comandos.</p>
                <Card>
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
                </Card>
            </div>
        </Page>
    );
}
