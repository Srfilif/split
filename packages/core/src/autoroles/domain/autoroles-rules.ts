/**
 * Reglas puras de autoroles: qué reglas aplican a un miembro y cómo cambian los roles de un menú.
 */
export interface RuleLike {
    roleId: string;
    target: 'all' | 'humans' | 'bots';
    delayMinutes: number;
}

/** Reglas que aplican a este miembro según sea persona o bot. */
export function matchingRules<T extends RuleLike>(rules: readonly T[], isBot: boolean): T[] {
    return rules.filter((rule) => rule.target === 'all' || (isBot ? rule.target === 'bots' : rule.target === 'humans'));
}

export interface RoleChange {
    add: string[];
    remove: string[];
}

/**
 * Roles que hay que dar y quitar cuando el miembro elige `selected` en un menú:
 * el menú es un conjunto, así que se da lo elegido que no tenía y se quita lo del menú que ya no eligió.
 * Los roles que no pertenecen al menú no se tocan nunca.
 */
export function computeSelectionChanges(
    menuRoleIds: readonly string[],
    selected: readonly string[],
    memberRoleIds: ReadonlySet<string>,
): RoleChange {
    const inMenu = new Set(menuRoleIds);
    const chosen = new Set(selected.filter((id) => inMenu.has(id)));
    const add = [...chosen].filter((id) => !memberRoleIds.has(id));
    const remove = menuRoleIds.filter((id) => !chosen.has(id) && memberRoleIds.has(id));
    return { add, remove };
}

/** Botón: alterna el rol. Devuelve la acción necesaria. */
export function toggleAction(roleId: string, memberRoleIds: ReadonlySet<string>): 'add' | 'remove' {
    return memberRoleIds.has(roleId) ? 'remove' : 'add';
}

export type ScheduleAction = 'ADD' | 'REMOVE';

export interface ScheduledChange {
    id: number;
    guildId: string;
    userId: string;
    roleId: string;
    action: ScheduleAction;
    runAt: Date;
}

/** Cambios cuya hora ya llegó, del más antiguo al más reciente. */
export function dueChanges<T extends { runAt: Date }>(changes: readonly T[], now: Date): T[] {
    return changes
        .filter((change) => change.runAt.getTime() <= now.getTime())
        .sort((a, b) => a.runAt.getTime() - b.runAt.getTime());
}

/** Puede el moderador (y el bot) gestionar este rol según la jerarquía? Posición mayor = más alto. */
export function canManageRole(rolePosition: number, actorHighestPosition: number, isOwner: boolean): boolean {
    return isOwner || rolePosition < actorHighestPosition;
}
