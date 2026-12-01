import {
    authMeSchema,
    customCommandSchema,
    reactionRolePanelsResponseSchema,
    customCommandsResponseSchema,
    errorEnvelopeSchema,
    guildsResponseSchema,
    moduleEnvelopeSchema,
    modulesResponseSchema,
    overviewResponseSchema,
    publicMetaSchema,
    autoRolesStateSchema,
    formSchema,
    roleMenuSchema,
    roleMenusResponseSchema,
    verificationStateSchema,
    formSubmissionsResponseSchema,
    formsResponseSchema,
    publicFormSchema,
    ticketPanelSchema,
    ticketPanelsResponseSchema,
} from '@split/contracts';
import type {
    AutoRolesConfig,
    FormSubmitBody,
    FormWrite,
    RoleMenuWrite,
    TicketPanelWrite,
    VerificationConfig,
} from '@split/contracts';
import type { ErrorCode } from '@split/contracts';

export const API_URL = import.meta.env?.VITE_API_URL ?? '';

export type ApiErrorCode = ErrorCode | 'NETWORK_ERROR' | 'BAD_RESPONSE';

export class ApiError extends Error {
    public readonly code: ApiErrorCode;
    public readonly status: number;
    public readonly details?: unknown;

    public constructor(code: ApiErrorCode, status: number, message: string, details?: unknown) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.details = details;
    }

    public static fromEnvelope(
        status: number,
        envelope: { error: string; code: ErrorCode; details?: unknown; botIn?: boolean },
    ): ApiError {
        return new ApiError(
            envelope.code,
            status,
            envelope.error,
            envelope.details ?? (envelope.botIn !== undefined ? { botIn: envelope.botIn } : undefined),
        );
    }
}

async function request<T>(path: string, init: RequestInit, parse: (data: unknown) => T): Promise<T> {
    let res: Response;
    try {
        res = await fetch(`${API_URL}${path}`, { credentials: 'include', ...init });
    } catch {
        throw new ApiError('NETWORK_ERROR', 0, 'No se pudo contactar con la API');
    }
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
        const envelope = errorEnvelopeSchema.safeParse(body);
        if (envelope.success) throw ApiError.fromEnvelope(res.status, envelope.data);
        throw new ApiError('BAD_RESPONSE', res.status, `La API respondió ${res.status}`);
    }
    try {
        return parse(body);
    } catch (error) {
        throw new ApiError('BAD_RESPONSE', res.status, 'Respuesta inesperada de la API', String(error));
    }
}

function asOk(data: unknown): { ok: boolean } {
    if (typeof data !== 'object' || data === null || (data as { ok?: unknown }).ok !== true) {
        throw new Error('bad logout envelope');
    }
    return { ok: true };
}

export const api = {
    meta: () => request('/api/public/meta', {}, (data) => publicMetaSchema.parse(data)),
    me: () => request('/auth/me', {}, (data) => authMeSchema.parse(data)),
    logout: () => request('/auth/logout', { method: 'POST' }, asOk),
    loginUrl: (returnTo?: string) =>
        `${API_URL}/auth/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`,
    guilds: () => request('/api/guilds', {}, (data) => guildsResponseSchema.parse(data)),
    overview: (guildId: string) =>
        request(`/api/guilds/${guildId}/overview`, {}, (data) => overviewResponseSchema.parse(data)),
    modules: () => request('/api/modules', {}, (data) => modulesResponseSchema.parse(data)),
    getModule: (guildId: string, moduleId: string) =>
        request(`/api/guilds/${guildId}/${moduleId}`, {}, (data) => moduleEnvelopeSchema.parse(data)),
    putModule: (guildId: string, moduleId: string, config: Record<string, unknown>) =>
        request(
            `/api/guilds/${guildId}/${moduleId}`,
            { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(config) },
            (data) => moduleEnvelopeSchema.parse(data),
        ),
    customCommands: (guildId: string) =>
        request(`/api/guilds/${guildId}/custom-commands`, {}, (data) => customCommandsResponseSchema.parse(data)),
    createCustomCommand: (guildId: string, body: { name: string; response: string }) =>
        request(
            `/api/guilds/${guildId}/custom-commands`,
            { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
            (data) => customCommandSchema.parse(data),
        ),
    reactionRoles: (guildId: string) =>
        request(`/api/guilds/${guildId}/reaction-roles`, {}, (data) => reactionRolePanelsResponseSchema.parse(data)),
    ticketPanels: (guildId: string) =>
        request(`/api/guilds/${guildId}/ticket-panels`, {}, (data) => ticketPanelsResponseSchema.parse(data)),
    saveTicketPanel: (guildId: string, id: number | null, body: TicketPanelWrite) =>
        request(
            `/api/guilds/${guildId}/ticket-panels${id === null ? '' : `/${id}`}`,
            {
                method: id === null ? 'POST' : 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
            },
            (data) => ticketPanelSchema.parse(data),
        ),
    deleteTicketPanel: (guildId: string, id: number) =>
        request(`/api/guilds/${guildId}/ticket-panels/${id}`, { method: 'DELETE' }, asOk),
    publishTicketPanel: (guildId: string, id: number) =>
        request(`/api/guilds/${guildId}/ticket-panels/${id}/publish`, { method: 'POST' }, asOk),
    autoRoles: (guildId: string) =>
        request(`/api/guilds/${guildId}/auto-roles`, {}, (data) => autoRolesStateSchema.parse(data)),
    saveAutoRoles: (guildId: string, body: AutoRolesConfig) =>
        request(
            `/api/guilds/${guildId}/auto-roles`,
            { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
            (data) => autoRolesStateSchema.parse(data),
        ),
    roleMenus: (guildId: string) =>
        request(`/api/guilds/${guildId}/role-menus`, {}, (data) => roleMenusResponseSchema.parse(data)),
    saveRoleMenu: (guildId: string, id: number | null, body: RoleMenuWrite) =>
        request(
            `/api/guilds/${guildId}/role-menus${id === null ? '' : `/${id}`}`,
            {
                method: id === null ? 'POST' : 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
            },
            (data) => roleMenuSchema.parse(data),
        ),
    deleteRoleMenu: (guildId: string, id: number) =>
        request(`/api/guilds/${guildId}/role-menus/${id}`, { method: 'DELETE' }, asOk),
    publishRoleMenu: (guildId: string, id: number) =>
        request(`/api/guilds/${guildId}/role-menus/${id}/publish`, { method: 'POST' }, asOk),
    verification: (guildId: string) =>
        request(`/api/guilds/${guildId}/verification`, {}, (data) => verificationStateSchema.parse(data)),
    saveVerification: (guildId: string, body: VerificationConfig) =>
        request(
            `/api/guilds/${guildId}/verification`,
            { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
            (data) => verificationStateSchema.parse(data),
        ),
    publishVerification: (guildId: string) =>
        request(`/api/guilds/${guildId}/verification/publish`, { method: 'POST' }, asOk),
    forms: (guildId: string) => request(`/api/guilds/${guildId}/forms`, {}, (data) => formsResponseSchema.parse(data)),
    saveForm: (guildId: string, id: string | null, body: FormWrite) =>
        request(
            `/api/guilds/${guildId}/forms${id === null ? '' : `/${id}`}`,
            {
                method: id === null ? 'POST' : 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
            },
            (data) => formSchema.parse(data),
        ),
    deleteForm: (guildId: string, id: string) =>
        request(`/api/guilds/${guildId}/forms/${id}`, { method: 'DELETE' }, asOk),
    formSubmissions: (guildId: string, id: string, page: number) =>
        request(`/api/guilds/${guildId}/forms/${id}/submissions?page=${page}`, {}, (data) =>
            formSubmissionsResponseSchema.parse(data),
        ),
    deleteFormSubmission: (guildId: string, id: string, submissionId: number) =>
        request(`/api/guilds/${guildId}/forms/${id}/submissions/${submissionId}`, { method: 'DELETE' }, asOk),
    formDefaults: (guildId: string, type: string) =>
        request(`/api/guilds/${guildId}/forms/defaults/${type}`, {}, (data) => data as FormWrite),
    exportFormUrl: (guildId: string, id: string) => `${API_URL}/api/guilds/${guildId}/forms/${id}/export`,
    publicForm: (id: string) => request(`/api/public/forms/${id}`, {}, (data) => publicFormSchema.parse(data)),
    submitPublicForm: (id: string, body: FormSubmitBody) =>
        request(
            `/api/public/forms/${id}/submit`,
            { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
            asOk,
        ),
    deleteCustomCommand: (guildId: string, name: string) =>
        request(`/api/guilds/${guildId}/custom-commands/${encodeURIComponent(name)}`, { method: 'DELETE' }, asOk),
};

export function isUnauthorized(error: unknown): boolean {
    return error instanceof ApiError && error.code === 'UNAUTHORIZED';
}
