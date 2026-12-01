import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
