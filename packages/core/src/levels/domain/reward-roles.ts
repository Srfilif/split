/**
 * Qué roles de recompensa debe tener un miembro según su nivel (funciones puras).
 */
export type RewardMode = 'STACK' | 'REPLACE';

export interface RewardEntry {
    level: number;
    roleId: string;
}

export interface RoleChanges {
    add: string[];
    remove: string[];
}

/**
 * - STACK: acumula todas las recompensas hasta el nivel actual.
 * - REPLACE: solo la más alta alcanzada; las demás recompensas se quitan.
 * `removeOnLevelDown` quita además las recompensas de niveles que el miembro ya no tiene.
 */
export function computeRoleChanges(
    rewards: readonly RewardEntry[],
    level: number,
    mode: RewardMode,
    removeOnLevelDown: boolean,
): RoleChanges {
    const reached = rewards.filter((entry) => entry.level <= level).sort((a, b) => a.level - b.level);
    const notReached = rewards.filter((entry) => entry.level > level);

    const keep = mode === 'REPLACE' ? reached.slice(-1) : reached;
    const keepIds = new Set(keep.map((entry) => entry.roleId));
    const remove = new Set<string>();

    if (mode === 'REPLACE') {
        for (const entry of reached) if (!keepIds.has(entry.roleId)) remove.add(entry.roleId);
    }
    if (removeOnLevelDown) {
        for (const entry of notReached) if (!keepIds.has(entry.roleId)) remove.add(entry.roleId);
    }
    return { add: [...keepIds], remove: [...remove] };
}

/** Si el canal o los roles del mensaje dan XP según el modo de la lista (deny = los listados no ganan; allow = solo los listados). */
export function passesList(ids: readonly string[], listed: readonly string[], mode: 'deny' | 'allow'): boolean {
    if (mode === 'allow') return listed.length === 0 || ids.some((id) => listed.includes(id));
    return !ids.some((id) => listed.includes(id));
}
