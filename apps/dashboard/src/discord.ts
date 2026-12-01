/** URLs del CDN de Discord (avatares e iconos). */
export function guildIconUrl(guildId: string, icon: string | null, size = 64): string | null {
    if (!icon) return null;
    return `https://cdn.discordapp.com/icons/${guildId}/${icon}.png?size=${size}`;
}

export function userAvatarUrl(userId: string, avatar: string | null, size = 64): string {
    if (!avatar) return `https://cdn.discordapp.com/embed/avatars/${Number(userId) % 6}.png`;
    return `https://cdn.discordapp.com/avatars/${userId}/${avatar}.png?size=${size}`;
}

export function inviteUrlFor(inviteUrl: string | null, guildId: string): string | null {
    if (!inviteUrl) return null;
    return `${inviteUrl}&guild_id=${guildId}&disable_guild_select=true`;
}
