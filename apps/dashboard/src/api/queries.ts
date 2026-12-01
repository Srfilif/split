import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
    AutoRolesConfig,
    FormSubmitBody,
    FormWrite,
    RoleMenuWrite,
    TicketPanelWrite,
    VerificationConfig,
} from '@split/contracts';
import { api } from './client';

export function useSession() {
    return useQuery({ queryKey: ['session'], queryFn: api.me, retry: false, staleTime: 5 * 60_1000 });
}

export function usePublicMeta() {
    return useQuery({ queryKey: ['public-meta'], queryFn: api.meta, staleTime: Infinity });
}

export function useGuilds() {
    return useQuery({
        queryKey: ['guilds'],
        queryFn: () => api.guilds().then((res) => res.guilds),
        staleTime: 60_1000,
    });
}

export function useModules() {
    return useQuery({
        queryKey: ['modules'],
        queryFn: () => api.modules().then((res) => res.modules),
        staleTime: Infinity,
    });
}

export function useOverview(guildId: string) {
    return useQuery({ queryKey: ['overview', guildId], queryFn: () => api.overview(guildId) });
}

export function useModuleConfig(guildId: string, moduleId: string, enabled = true) {
    return useQuery({
        queryKey: ['module', guildId, moduleId],
        queryFn: () => api.getModule(guildId, moduleId).then((res) => res.config),
        enabled,
    });
}

export function useSaveModule(guildId: string, moduleId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (config: Record<string, unknown>) => api.putModule(guildId, moduleId, config),
        onSuccess: (data) => {
            client.setQueryData(['module', guildId, moduleId], data.config);
            void client.invalidateQueries({ queryKey: ['overview', guildId] });
        },
    });
}

export function useCustomCommands(guildId: string) {
    return useQuery({ queryKey: ['custom-commands', guildId], queryFn: () => api.customCommands(guildId) });
}

export function useReactionRoles(guildId: string) {
    return useQuery({ queryKey: ['reaction-roles', guildId], queryFn: () => api.reactionRoles(guildId) });
}

export function useCreateCustomCommand(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (body: { name: string; response: string }) => api.createCustomCommand(guildId, body),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['custom-commands', guildId] }),
    });
}

export function useDeleteCustomCommand(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (name: string) => api.deleteCustomCommand(guildId, name),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['custom-commands', guildId] }),
    });
}

export function useTicketPanels(guildId: string) {
    return useQuery({
        queryKey: ['ticket-panels', guildId],
        queryFn: () => api.ticketPanels(guildId),
        // Mientras el bot publica un panel, se refresca para mostrar el resultado.
        refetchInterval: (query) => (query.state.data?.panels.some((panel) => panel.publishRequestedAt) ? 3000 : false),
    });
}

export function useSaveTicketPanel(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (input: { id: number | null; body: TicketPanelWrite }) =>
            api.saveTicketPanel(guildId, input.id, input.body),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['ticket-panels', guildId] }),
    });
}

export function useDeleteTicketPanel(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => api.deleteTicketPanel(guildId, id),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['ticket-panels', guildId] }),
    });
}

export function usePublishTicketPanel(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => api.publishTicketPanel(guildId, id),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['ticket-panels', guildId] }),
    });
}

export function useAutoRoles(guildId: string) {
    return useQuery({ queryKey: ['auto-roles', guildId], queryFn: () => api.autoRoles(guildId) });
}

export function useSaveAutoRoles(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (body: AutoRolesConfig) => api.saveAutoRoles(guildId, body),
        onSuccess: (data) => client.setQueryData(['auto-roles', guildId], data),
    });
}

export function useRoleMenus(guildId: string) {
    return useQuery({
        queryKey: ['role-menus', guildId],
        queryFn: () => api.roleMenus(guildId),
        refetchInterval: (query) => (query.state.data?.menus.some((menu) => menu.publishRequestedAt) ? 3000 : false),
    });
}

export function useSaveRoleMenu(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (input: { id: number | null; body: RoleMenuWrite }) =>
            api.saveRoleMenu(guildId, input.id, input.body),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['role-menus', guildId] }),
    });
}

export function useDeleteRoleMenu(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => api.deleteRoleMenu(guildId, id),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['role-menus', guildId] }),
    });
}

export function usePublishRoleMenu(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => api.publishRoleMenu(guildId, id),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['role-menus', guildId] }),
    });
}

export function useVerification(guildId: string) {
    return useQuery({
        queryKey: ['verification', guildId],
        queryFn: () => api.verification(guildId),
        refetchInterval: (query) => (query.state.data?.publishRequestedAt ? 3000 : false),
    });
}

export function useSaveVerification(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (body: VerificationConfig) => api.saveVerification(guildId, body),
        onSuccess: (data) => client.setQueryData(['verification', guildId], data),
    });
}

export function usePublishVerification(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: () => api.publishVerification(guildId),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['verification', guildId] }),
    });
}

export function useForms(guildId: string) {
    return useQuery({ queryKey: ['forms', guildId], queryFn: () => api.forms(guildId) });
}

export function useSaveForm(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (input: { id: string | null; body: FormWrite }) => api.saveForm(guildId, input.id, input.body),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['forms', guildId] }),
    });
}

export function useDeleteForm(guildId: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => api.deleteForm(guildId, id),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['forms', guildId] }),
    });
}

export function useFormSubmissions(guildId: string, id: string, page: number) {
    return useQuery({
        queryKey: ['form-submissions', guildId, id, page],
        queryFn: () => api.formSubmissions(guildId, id, page),
    });
}

export function useDeleteFormSubmission(guildId: string, id: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (submissionId: number) => api.deleteFormSubmission(guildId, id, submissionId),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['form-submissions', guildId, id] }),
    });
}

export function usePublicForm(id: string) {
    return useQuery({ queryKey: ['public-form', id], queryFn: () => api.publicForm(id), retry: false });
}

export function useSubmitPublicForm(id: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (body: FormSubmitBody) => api.submitPublicForm(id, body),
        onSuccess: () => void client.invalidateQueries({ queryKey: ['public-form', id] }),
    });
}

export function useLogout() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: api.logout,
        onSuccess: () => {
            void client.removeQueries({ queryKey: ['session'] });
            void client.invalidateQueries();
        },
    });
}
