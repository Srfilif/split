/**
 * Reglas puras de los paneles de tickets: nombres de canal, textos con variables, permisos y límites.
 */
export interface TicketTextVars {
    userMention?: string;
    userName?: string;
    panelName?: string;
    ticketNumber?: number | string;
    staffMention?: string;
    reason?: string;
}

const VARS: Array<[string, keyof TicketTextVars]> = [
    ['user.mention', 'userMention'],
    ['user.name', 'userName'],
    ['panel.name', 'panelName'],
    ['ticket.number', 'ticketNumber'],
    ['staff.mention', 'staffMention'],
    ['reason', 'reason'],
];

/** Sustituye {user.mention}, {panel.name}… Las variables desconocidas o ausentes se dejan tal cual. */
export function resolveTicketText(text: string, vars: TicketTextVars): string {
    let result = text;
    for (const [token, key] of VARS) {
        const value = vars[key];
        if (value !== undefined) result = result.split(`{${token}}`).join(String(value));
    }
    return result;
}

const MAX_CHANNEL_NAME = 100;

/** Nombre válido de canal de Discord a partir de la plantilla ({number}, {user.name}, {panel.name}). */
export function renderPanelChannelName(
    template: string,
    vars: { number: number; username: string; panelName: string },
): string {
    const filled = template
        .split('{number}')
        .join(String(vars.number))
        .split('{user.name}')
        .join(vars.username)
        .split('{panel.name}')
        .join(vars.panelName);
    const clean = filled
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9_-]/g, '')
        .replace(/-{2,}/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, MAX_CHANNEL_NAME);
    return clean || `ticket-${vars.number}`;
}

export interface PanelStaffInput {
    hasManageGuild: boolean;
    supportRoleIds: readonly string[];
    memberRoleIds: readonly string[] | null;
}

/** Staff del panel: administradores del servidor o quien tenga un rol de soporte (sin roles: solo administradores). */
export function isPanelStaff(input: PanelStaffInput): boolean {
    if (input.memberRoleIds === null) return false;
    if (input.hasManageGuild) return true;
    return input.supportRoleIds.some((roleId) => input.memberRoleIds?.includes(roleId));
}

export function hasReachedTicketLimit(openCount: number, max: number): boolean {
    return openCount >= max;
}
