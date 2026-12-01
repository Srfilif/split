/**
 * IDs con marca (branded types): un GuildId no se puede pasar
 * donde se espera un UserId aunque ambos sean strings por debajo.
 */
declare const brand: unique symbol;

export type Brand<T, TName> = T & { readonly [brand]: TName };

export type GuildId = Brand<string, 'GuildId'>;
export type UserId = Brand<string, 'UserId'>;
export type ChannelId = Brand<string, 'ChannelId'>;
export type RoleId = Brand<string, 'RoleId'>;
export type MessageId = Brand<string, 'MessageId'>;

export function asGuildId(value: string): GuildId {
    return value as GuildId;
}

export function asUserId(value: string): UserId {
    return value as UserId;
}

export function asChannelId(value: string): ChannelId {
    return value as ChannelId;
}

export function asRoleId(value: string): RoleId {
    return value as RoleId;
}
