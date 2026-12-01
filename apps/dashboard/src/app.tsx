import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';
import { GuildListPage } from './features/guilds/GuildListPage';
import { GuildLayout } from './features/guilds/GuildLayout';
import { OverviewPage } from './features/overview/OverviewPage';
import { ModulePage } from './features/modules/ModulePage';
import { ReactionRolesPage } from './features/reaction-roles/ReactionRolesPage';
import { CustomCommandsPage } from './features/custom-commands/CustomCommandsPage';
import { TicketPanelEditor } from './features/tickets/TicketPanelEditor';
import { TicketPanelsPage } from './features/tickets/TicketPanelsPage';

function NotFoundPage(): React.JSX.Element {
    return (
        <div className="mx-auto max-w-xl p-8 text-center">
            <h1 className="text-2xl font-bold">404</h1>
            <p className="mt-2 text-muted">Esta página no existe.</p>
            <a className="mt-4 inline-block text-brand hover:underline" href="/guilds">
                Volver a mis servidores
            </a>
        </div>
    );
}

export function App(): React.JSX.Element {
    return (
        <Routes>
            <Route path="/login" element={<LoginPage />} />
            {/* La API redirige aquí tras el OAuth; cae a la lista de servidores. */}
            <Route path="/dashboard" element={<Navigate to="/guilds" replace />} />
            <Route element={<RequireAuth />}>
                <Route path="/" element={<Navigate to="/guilds" replace />} />
                <Route path="/guilds" element={<GuildListPage />} />
                <Route path="/guilds/:guildId" element={<GuildLayout />}>
                    <Route index element={<OverviewPage />} />
                    <Route path="tickets" element={<TicketPanelsPage />} />
                    <Route path="tickets/:panelId" element={<TicketPanelEditor />} />
                    <Route path="modules/:moduleId" element={<ModulePage />} />
                    <Route path="custom-commands" element={<CustomCommandsPage />} />
                    <Route path="reaction-roles" element={<ReactionRolesPage />} />
                </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
}
