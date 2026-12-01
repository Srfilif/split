/**
 * utils/placeholders.js
 * Motor de placeholders compartido por bienvenida, salidas y DM.
 *
 * Placeholders soportados:
 *  {user}         → mención del usuario
 *  {username}     → username (sin discriminante)
 *  {displayName}  → apodo o username
 *  {tag}          → username#0000 (o username si no tiene)
 *  {id}           → ID del usuario
 *  {avatar}       → URL del avatar
 *  {guild}        → nombre del servidor
 *  {guildName}    → nombre del servidor (alias)
 *  {memberCount}  → número de miembros actual
 *  {memberOrdinal}→ posición ordinal del miembro (1º, 2º, 3º...)
 *  {accountAge}   → antigüedad de la cuenta (relativa, ej. "3 meses")
 *  {joinAge}      → antigüedad en el servidor (relativa)
 *  {joinedAt}     → fecha de ingreso al servidor (timestamp Discord)
 *  {createdAt}    → fecha de creación de la cuenta (timestamp Discord)
 *  {serverIcon}   → URL del ícono del servidor
 *  {channel}      → mención del canal configurado (si aplica)
 */

/**
 * Formatea una duración en ms a texto relativo legible en español.
 * @param {number} ms
 * @returns {string}
 */
function formatDuration(ms) {
    if (ms < 0) ms = 0;
    const minutes = Math.floor(ms / 60000);
    if (minutes < 1) return 'menos de un minuto';
    if (minutes < 60) return `${minutes} minuto${minutes !== 1 ? 's' : ''}`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hora${hours !== 1 ? 's' : ''}`;

    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} día${days !== 1 ? 's' : ''}`;

    const months = Math.floor(days / 30.44);
    if (months < 12) return `${months} mes${months !== 1 ? 'es' : ''}`;

    const years = Math.floor(days / 365.25);
    return `${years} año${years !== 1 ? 's' : ''}`;
}

/**
 * Convierte un número a ordinal en español (1º, 2º, 3º...).
 * @param {number} n
 * @returns {string}
 */
function ordinal(n) {
    return `${n}º`;
}

/**
 * Procesa una plantilla con placeholders para un miembro.
 * @param {string} template
 * @param {import('discord.js').GuildMember} member
 * @param {object} [options]
 * @param {string} [options.channelId] Canal asociado a la acción (para {channel})
 * @param {string} [options.reason] Razón (para salidas forzadas, futuro)
 * @returns {string}
 */
function processPlaceholders(
    template,
    member,
    options: {
        channelId?: string;
        reason?: string;
        inviter?: { id: string | null; name: string; count: number } | null;
    } = {},
) {
    if (!template) return '';

    const user = member.user;
    const guild = member.guild;
    const now = Date.now();

    const createdAt = user.createdAt;
    const joinedAt = member.joinedAt ?? new Date(now);

    const map = {
        user: `<@${member.id}>`,
        username: user.username,
        displayName: member.displayName ?? user.username,
        tag: user.tag ?? user.username,
        id: member.id,
        avatar: user.displayAvatarURL({ size: 512 }),
        guild: guild.name,
        guildName: guild.name,
        memberCount: guild.memberCount.toString(),
        memberOrdinal: ordinal(guild.memberCount),
        accountAge: formatDuration(now - createdAt.getTime()),
        joinAge: formatDuration(now - joinedAt.getTime()),
        joinedAt: `<t:${Math.floor(joinedAt.getTime() / 1000)}:F>`,
        createdAt: `<t:${Math.floor(createdAt.getTime() / 1000)}:F>`,
        serverIcon: guild.iconURL({ size: 512 }) ?? '',
        channel: options.channelId ? `<#${options.channelId}>` : '',
    };
    // Alias con punto ({user.mention}, {server.name}…) para plantillas del dashboard.
    Object.assign(map, {
        'user.mention': map.user,
        'user.name': map.username,
        'user.displayName': map.displayName,
        'user.id': map.id,
        'user.avatar': map.avatar,
        'server.name': map.guild,
        'server.icon': map.serverIcon,
        'server.members': map.memberCount,
        'member.ordinal': map.memberOrdinal,
        'inviter.mention': options.inviter?.id ? `<@${options.inviter.id}>` : 'Desconocido',
        'inviter.name': options.inviter?.name ?? 'Desconocido',
        'invites.count': String(options.inviter?.count ?? 0),
    });

    return template.replace(/\{([\w.]+)\}/g, (match, key) => {
        const value = map[key];
        return value !== undefined ? String(value) : match; // placeholder desconocido se deja igual
    });
}

/**
 * Devuelve la lista de placeholders disponibles (para el comando de ayuda).
 * @returns {Array<{name: string, description: string, example: string}>}
 */
function listPlaceholders() {
    return [
        { name: '{user}', description: 'Mención del usuario', example: '¡Bienvenido {user}!' },
        { name: '{username}', description: 'Nombre de usuario', example: 'Hola {username}' },
        { name: '{displayName}', description: 'Apodo o nombre visible', example: '¡Ey {displayName}!' },
        { name: '{tag}', description: 'Usuario completo', example: '{tag} entró' },
        { name: '{id}', description: 'ID del usuario', example: 'ID: {id}' },
        { name: '{avatar}', description: 'URL del avatar', example: '[Avatar]({avatar})' },
        { name: '{guild}', description: 'Nombre del servidor', example: 'Bienvenido a {guild}' },
        { name: '{memberCount}', description: 'Miembros actuales', example: 'Eres el #{memberCount}' },
        { name: '{memberOrdinal}', description: 'Posición ordinal', example: 'Miembro {memberOrdinal}' },
        { name: '{accountAge}', description: 'Antigüedad de la cuenta de Discord', example: 'Cuenta con {accountAge}' },
        { name: '{joinAge}', description: 'Antigüedad en el servidor', example: 'Llevas {joinAge} aquí' },
        { name: '{joinedAt}', description: 'Fecha de ingreso ( Discord )', example: 'Entraste {joinedAt}' },
        { name: '{createdAt}', description: 'Fecha de creación de la cuenta', example: 'Cuenta creada {createdAt}' },
        { name: '{serverIcon}', description: 'URL del ícono del servidor', example: '[Icono]({serverIcon})' },
        { name: '{channel}', description: 'Mención del canal configurado', example: 'Ve a {channel}' },
    ];
}

export default { processPlaceholders, listPlaceholders, formatDuration, ordinal };
