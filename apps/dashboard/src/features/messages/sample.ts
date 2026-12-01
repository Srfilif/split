/** Datos de ejemplo para la vista previa: mismos placeholders que resuelve el bot. */
export function sampleResolver(guildName: string): (text: string) => string {
    const map: Record<string, string> = {
        user: '@Nuevo',
        username: 'nuevo',
        displayName: 'Nuevo',
        tag: 'nuevo',
        id: '123456789012345678',
        avatar: '',
        guild: guildName,
        guildName,
        memberCount: '1.024',
        memberOrdinal: '1.024º',
        accountAge: '2 años',
        joinAge: 'menos de un minuto',
        joinedAt: 'hoy',
        createdAt: 'hace 2 años',
        serverIcon: '',
        channel: '#general',
        'user.mention': '@Nuevo',
        'user.name': 'nuevo',
        'user.displayName': 'Nuevo',
        'user.id': '123456789012345678',
        'user.avatar': '',
        'server.name': guildName,
        'server.icon': '',
        'server.members': '1.024',
        'member.ordinal': '1.024º',
        'inviter.mention': '@Lucía',
        'inviter.name': 'Lucía',
        'invites.count': '12',
    };
    return (text) => text.replace(/\{([\w.]+)\}/g, (match, key: string) => map[key] ?? match);
}

export const PLACEHOLDERS = [
    '{user.mention}',
    '{user.name}',
    '{server.name}',
    '{server.members}',
    '{member.ordinal}',
    '{inviter.mention}',
    '{invites.count}',
    '{memberCount}',
    '{accountAge}',
    '{joinedAt}',
] as const;
