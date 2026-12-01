import { Navigate, Outlet } from 'react-router-dom';
import { isUnauthorized } from '../../api/client';
import { useSession } from '../../api/queries';
import { ErrorBox, Page, Spinner } from '../../components/ui';

export function RequireAuth(): React.JSX.Element {
    const session = useSession();

    if (session.isPending) {
        return (
            <Page>
                <Spinner label="Comprobando sesión…" />
            </Page>
        );
    }
    if (session.error && !isUnauthorized(session.error)) {
        return (
            <Page>
                <ErrorBox error={session.error} retry={() => void session.refetch()} />
            </Page>
        );
    }
    if (!session.data) return <Navigate to="/login" replace />;
    return <Outlet />;
}
