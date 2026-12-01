import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';
import { GuildListPage } from './features/guilds/GuildListPage';
import { GuildLayout } from './features/guilds/GuildLayout';
import { OverviewPage } from './features/overview/OverviewPage';
import { ModulePage } from './features/modules/ModulePage';
import { ReactionRolesPage } from './features/reaction-roles/ReactionRolesPage';
import { CustomCommandsPage } from './features/custom-commands/CustomCommandsPage';
import { VerificationPage } from './features/verification/VerificationPage';
import { AutoRolesPage } from './features/autoroles/AutoRolesPage';
import { RoleMenuEditor } from './features/autoroles/RoleMenuEditor';
import { RoleMenusPage } from './features/autoroles/RoleMenusPage';
import { FormEditor } from './features/forms/FormEditor';
import { FormsPage } from './features/forms/FormsPage';
import { PublicFormPage } from './features/forms/PublicFormPage';
import { SubmissionsPage } from './features/forms/SubmissionsPage';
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
            {/* Formulario público: no exige sesión de gestor. */}
            <Route path="/f/:formId" element={<PublicFormPage />} />
            {/* La API redirige aquí tras el OAuth; cae a la lista de servidores. */}
            <Route path="/dashboard" element={<Navigate to="/guilds" replace />} />
            <Route element={<RequireAuth />}>
                <Route path="/" element={<Navigate to="/guilds" replace />} />
                <Route path="/guilds" element={<GuildListPage />} />
                <Route path="/guilds/:guildId" element={<GuildLayout />}>
                    <Route index element={<OverviewPage />} />
                    <Route path="verification" element={<VerificationPage />} />
                    <Route path="auto-roles" element={<AutoRolesPage />} />
                    <Route path="role-menus" element={<RoleMenusPage />} />
                    <Route path="role-menus/:menuId" element={<RoleMenuEditor />} />
                    <Route path="forms" element={<FormsPage />} />
                    <Route path="forms/:formId" element={<FormEditor />} />
                    <Route path="forms/:formId/submissions" element={<SubmissionsPage />} />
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
