/**
 * Reglas puras de tickets: nombres de canal y permisos de staff.
 */
export function buildChannelName(ticketNumber: number, username: string): string {
    const rawName =
        username
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .slice(0, 20) || 'user';
    return `ticket-${String(ticketNumber).padStart(4, '0')}-${rawName}`;
}

export interface StaffCheckInput {
    hasManageGuild: boolean;
    hasManageMessages: boolean;
    supportRoleId: string | null;
    memberRoleIds: string[] | null;
}

/** Staff: ManageGuild, ManageMessages o rol de soporte. Sin miembro → false. */
export function isTicketStaff(input: StaffCheckInput): boolean {
    if (input.memberRoleIds === null) return false;
    if (input.hasManageGuild || input.hasManageMessages) return true;
    return Boolean(input.supportRoleId && input.memberRoleIds.includes(input.supportRoleId));
}
