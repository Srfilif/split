/** Discord permite como máximo 5 filas de 5 botones por mensaje. */
export const MAX_ITEMS_PER_PANEL = 25;

export type RoleToggle = 'add' | 'remove';

/** Decide si el botón añade o quita el rol según los roles actuales del miembro. */
export function decideToggle(memberRoleIds: readonly string[], roleId: string): RoleToggle {
    return memberRoleIds.includes(roleId) ? 'remove' : 'add';
}

/** customId de los botones: `rr:<panelId>:<roleId>`. */
export function buildCustomId(panelId: number, roleId: string): string {
    return `rr:${panelId}:${roleId}`;
}

export function parseCustomId(customId: string): { panelId: number; roleId: string } | null {
    const match = /^rr:(\d+):(\d+)$/.exec(customId);
    if (!match) return null;
    return { panelId: Number(match[1]), roleId: match[2] as string };
}
