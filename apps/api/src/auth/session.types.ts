export interface DiscordSessionUser {
    id: string;
    username: string;
    avatar: string | null;
    globalName: string | null;
}

export interface DiscordGuildRef {
    id: string;
    name: string;
    icon: string | null;
    owner: boolean;
    permissions: string;
}

export interface SessionData {
    accessToken: string;
    refreshToken: string | null;
    expiresAt: number;
    user: DiscordSessionUser;
    createdAt: number;
    guildsCache: DiscordGuildRef[] | null;
    guildsFetchedAt: number;
}
