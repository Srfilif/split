/**
 * Detección pura de la invitación usada al entrar un miembro (sin Discord ni base de datos).
 */
export interface InviteSnapshot {
    uses: number;
    maxUses: number;
    inviterId: string | null;
}

export interface InviteUsage {
    code: string;
    inviterId: string | null;
}

/**
 * Compara la caché previa con las invitaciones actuales:
 * 1) una invitación cuyo contador subió; 2) si no hay ninguna, una que desapareció
 *    con un solo uso restante (agotó `maxUses` justo con esta entrada).
 * Devuelve null si el resultado es ambiguo o no hay candidata (vanity URL, widget, etc.).
 */
export function detectUsedInvite(
    before: Map<string, InviteSnapshot>,
    after: Map<string, InviteSnapshot>,
): InviteUsage | null {
    const bumped: InviteUsage[] = [];
    for (const [code, now] of after) {
        const previous = before.get(code);
        if (now.uses > (previous?.uses ?? 0)) bumped.push({ code, inviterId: now.inviterId });
    }
    if (bumped.length === 1) return bumped[0] ?? null;
    if (bumped.length > 1) return null;

    const exhausted: InviteUsage[] = [];
    for (const [code, previous] of before) {
        if (!after.has(code) && previous.maxUses > 0 && previous.uses + 1 === previous.maxUses) {
            exhausted.push({ code, inviterId: previous.inviterId });
        }
    }
    return exhausted.length === 1 ? (exhausted[0] ?? null) : null;
}
