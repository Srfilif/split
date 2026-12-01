/**
 * Payloads de log puros (POJOs): los 26 builders + render de texto plano.
 * Migrado tal cual desde loggerService.js (sin discord.js).
 */
import { CATEGORY_COLORS, EVENT_MAP } from './log-events.js';

export type LogEventData = Record<string, unknown>;

export interface LogEmbedField {
    name: string;
    value: string;
    inline?: boolean;
}

export interface LogPayloadData {
    title?: string;
    description?: string;
    fields?: LogEmbedField[];
    thumbnail?: string | null;
    footer?: string;
    timestamp?: Date | number | null;
}

interface ChangeRow {
    name: string;
    value: string;
    inline?: boolean;
}

function changeList(value: unknown): ChangeRow[] {
    if (!Array.isArray(value)) return [];
    return value as ChangeRow[];
}

export function truncateText(text: string, max: number): string {
    if (text.length <= max) return text;
    return `${text.slice(0, max - 3)}...`;
}

/** Color por defecto según la categoría del evento. */
export function categoryColorForEvent(event: string): string {
    const category = EVENT_MAP[event]?.category ?? 'server';
    return CATEGORY_COLORS[category] ?? '#5865F2';
}

/** user#tag → semilla para avatar por defecto. */
export function tagSeed(tag: string): number {
    let hash = 0;
    for (const char of tag) hash = (hash + char.charCodeAt(0)) % 6;
    return hash;
}

/** Categoría de setup (canal destino) para cada evento. */
export function setupCategoryForEvent(event: string): string {
    if (event.includes('MESSAGE')) return 'messages';
    if (event.includes('MEMBER')) return 'members';
    if (event.includes('VOICE')) return 'voice';
    if (event.includes('ROLE')) return 'roles';
    if (event.includes('CHANNEL')) return 'channels';
    if (event.includes('AUTOMOD')) return 'moderation';
    return 'server';
}

export function renderPlainLog(payload: { title?: string; description?: string; fields?: LogEmbedField[] }): string {
    let text = `**${payload.title ?? 'Log'}**\n${payload.description ?? ''}`;
    for (const field of payload.fields ?? []) {
        text += `\n**${field.name}:** ${field.value}`;
    }
    if (text.length > 2000) text = `${text.slice(0, 1997)}...`;
    return text;
}

export function buildLogPayload(event: string, data: LogEventData = {}): LogPayloadData {
    switch (event) {
        case 'MESSAGE_DELETE': {
            return {
                title: '🗑️ Mensaje eliminado',
                description: truncateText((data.content as string) || '*Sin contenido de texto*', 2000),
                fields: [
                    { name: 'Autor', value: `${data.authorTag as string} (${data.authorId as string})`, inline: true },
                    { name: 'Canal', value: `<#${data.channelId as string}>`, inline: true },
                    ...((data.attachmentsCount as number) > 0
                        ? [{ name: 'Adjuntos', value: `${data.attachmentsCount as number} archivo(s)`, inline: true }]
                        : []),
                ],
                thumbnail: data.avatarUrl as string,
                footer: `ID: ${data.messageId as string}`,
                timestamp: data.createdAt as Date,
            };
        }

        case 'MESSAGE_EDIT': {
            return {
                title: '✏️ Mensaje editado',
                fields: [
                    { name: 'Autor', value: `${data.authorTag as string} (${data.authorId as string})`, inline: true },
                    { name: 'Canal', value: `<#${data.channelId as string}>`, inline: true },
                    { name: 'Antes', value: truncateText((data.before as string) || '*vacío*', 1000) },
                    { name: 'Después', value: truncateText((data.after as string) || '*vacío*', 1000) },
                ],
                thumbnail: data.avatarUrl as string,
                footer: `ID: ${data.messageId as string}`,
                timestamp: Date.now(),
            };
        }

        case 'MESSAGE_BULK_DELETE': {
            return {
                title: '🗃️ Borrado masivo',
                description: `Se eliminaron **${data.count as number}** mensajes.`,
                fields: [{ name: 'Canal', value: `<#${data.channelId as string}>`, inline: true }],
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_JOIN': {
            return {
                title: '👤 Miembro nuevo',
                description: data.memberCount
                    ? `¡Bienvenido/a! Eres el miembro **#${data.memberCount as number}**.`
                    : '¡Bienvenido al servidor!',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    {
                        name: 'Cuenta creada',
                        value: `<t:${Math.floor(new Date(data.createdAt as string).getTime() / 1000)}:R>`,
                        inline: true,
                    },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_LEAVE': {
            return {
                title: '👋 Miembro salió',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Roles', value: (data.roles as string) || 'Ninguno', inline: true },
                    {
                        name: 'Se unió',
                        value: data.joinedAt
                            ? `<t:${Math.floor(new Date(data.joinedAt as string).getTime() / 1000)}:F>`
                            : 'Desconocido',
                        inline: true,
                    },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_BAN': {
            return {
                title: '🔨 Miembro baneado',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Razón', value: (data.reason as string) || 'Sin razón especificada', inline: true },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_UNBAN': {
            return {
                title: '✅ Ban revocado',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Desbaneado por', value: (data.executedBy as string) || 'Desconocido', inline: true },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_KICK': {
            return {
                title: '🥾 Miembro expulsado',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Razón', value: (data.reason as string) || 'Sin razón especificada', inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Expulsado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_TIMEOUT': {
            return {
                title: data.active ? '⏱️ Miembro silenciado' : '🔊 Silencio retirado',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    ...(data.active && data.timeoutUntil
                        ? [
                              {
                                  name: 'Hasta',
                                  value: `<t:${Math.floor(new Date(data.timeoutUntil as string).getTime() / 1000)}:F>`,
                                  inline: true,
                              },
                          ]
                        : []),
                    ...(data.executedBy
                        ? [{ name: 'Ejecutado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_ROLE_UPDATE': {
            const added = (data.rolesAdded as Array<{ id: string; name: string }>).map((r) => `<@&${r.id}>`).join(', ');
            const removed = (data.rolesRemoved as Array<{ id: string; name: string }>)
                .map((r) => `<@&${r.id}>`)
                .join(', ');
            return {
                title: '🏷️ Roles actualizados',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    ...(added ? [{ name: 'Añadidos', value: added, inline: true }] : []),
                    ...(removed ? [{ name: 'Quitados', value: removed, inline: true }] : []),
                    ...(data.executedBy
                        ? [{ name: 'Ejecutado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'MEMBER_NICKNAME_UPDATE': {
            return {
                title: '📝 Apodo cambiado',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Antes', value: (data.before as string) || '*ninguno*', inline: true },
                    { name: 'Después', value: (data.after as string) || '*ninguno*', inline: true },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'ROLE_CREATE': {
            return {
                title: '🛡️ Rol creado',
                fields: [
                    { name: 'Nombre', value: `@${data.name as string}`, inline: true },
                    { name: 'Color', value: (data.color as string) || '#000000', inline: true },
                    { name: 'ID', value: data.roleId as string, inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Creado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                timestamp: Date.now(),
            };
        }

        case 'ROLE_DELETE': {
            return {
                title: '🗑️ Rol eliminado',
                fields: [
                    { name: 'Nombre', value: `@${data.name as string}`, inline: true },
                    { name: 'ID', value: data.roleId as string, inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Eliminado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                timestamp: Date.now(),
            };
        }

        case 'ROLE_UPDATE': {
            const changes = changeList(data.changes);
            return {
                title: '✏️ Rol editado',
                description: changes.length > 0 ? undefined : 'Se actualizó un rol (sin cambios detectables).',
                fields: [
                    { name: 'Rol', value: `@${data.name as string} (${data.roleId as string})`, inline: false },
                    ...changes,
                ],
                timestamp: Date.now(),
            };
        }

        case 'CHANNEL_CREATE': {
            return {
                title: '📢 Canal creado',
                fields: [
                    { name: 'Nombre', value: `#${data.name as string}`, inline: true },
                    { name: 'Tipo', value: data.typeName as string, inline: true },
                    { name: 'ID', value: data.channelId as string, inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Creado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                timestamp: Date.now(),
            };
        }

        case 'CHANNEL_DELETE': {
            return {
                title: '📉 Canal eliminado',
                fields: [
                    { name: 'Nombre', value: `#${data.name as string}`, inline: true },
                    { name: 'Tipo', value: data.typeName as string, inline: true },
                    { name: 'ID', value: data.channelId as string, inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Eliminado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                timestamp: Date.now(),
            };
        }

        case 'CHANNEL_UPDATE': {
            const changes = changeList(data.changes);
            return {
                title: '🔧 Canal editado',
                description: changes.length > 0 ? undefined : 'Se actualizó un canal (sin cambios detectables).',
                fields: [
                    { name: 'Canal', value: `#${data.name as string} (${data.channelId as string})`, inline: false },
                    ...changes,
                ],
                timestamp: Date.now(),
            };
        }

        case 'VOICE_JOIN': {
            return {
                title: '🔊 Entró a voz',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Canal', value: (data.channelName as string) || 'Desconocido', inline: true },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'VOICE_LEAVE': {
            return {
                title: '🔇 Salió de voz',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Canal', value: (data.channelName as string) || 'Desconocido', inline: true },
                    ...(data.durationText
                        ? [{ name: 'Duración', value: data.durationText as string, inline: true }]
                        : []),
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'VOICE_MOVE': {
            return {
                title: '🔀 Movido de canal',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    ...(data.movedByMod
                        ? [{ name: 'Movido por', value: data.movedByMod as string, inline: true }]
                        : []),
                    {
                        name: 'Move',
                        value: `${data.fromChannel as string} → ${data.toChannel as string} — ${data.fromChannel as string}`,
                        inline: false,
                    },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'VOICE_UPDATE': {
            const changes = changeList(data.changes);
            return {
                title: '🎙️ Estado de voz actualizado',
                description:
                    changes.length > 0 ? undefined : 'Se actualizó el estado de voz (sin cambios detectables).',
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    ...changes,
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        case 'GUILD_UPDATE': {
            const changes = changeList(data.changes);
            if (changes.length === 0) {
                return {
                    title: '🏠 Servidor actualizado',
                    description: 'Se actualizó el servidor (sin cambios detectables).',
                    timestamp: Date.now(),
                };
            }
            return {
                title: '🏠 Servidor actualizado',
                fields: changes,
                timestamp: Date.now(),
            };
        }

        case 'EMOJI_CREATE': {
            return {
                title: '😀 Emoji creado',
                fields: [
                    { name: 'Nombre', value: `:${data.name as string}:`, inline: true },
                    { name: 'ID', value: data.emojiId as string, inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Creado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                thumbnail: (data.imageUrl as string) || null,
                timestamp: Date.now(),
            };
        }

        case 'EMOJI_DELETE': {
            return {
                title: '🗑️ Emoji eliminado',
                fields: [
                    { name: 'Nombre', value: `:${data.name as string}:`, inline: true },
                    { name: 'ID', value: data.emojiId as string, inline: true },
                    ...(data.executedBy
                        ? [{ name: 'Eliminado por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                timestamp: Date.now(),
            };
        }

        case 'INVITE_CREATE': {
            return {
                title: '🔗 Invitación creada',
                fields: [
                    {
                        name: 'Código',
                        value: `[${data.code as string}](https://discord.gg/${data.code as string})`,
                        inline: true,
                    },
                    { name: 'Canal', value: `<#${data.channelId as string}>`, inline: true },
                    { name: 'Creada por', value: (data.inviterTag as string) || 'Desconocido', inline: true },
                    { name: 'Expira', value: (data.expiresText as string) || 'Nunca', inline: true },
                    { name: 'Usos máximos', value: `${(data.maxUses as number | null) ?? 'Ilimitados'}`, inline: true },
                ],
                timestamp: Date.now(),
            };
        }

        case 'INVITE_DELETE': {
            return {
                title: '❌ Invitación eliminada',
                fields: [
                    { name: 'Código', value: (data.code as string) || 'Desconocido', inline: true },
                    {
                        name: 'Canal',
                        value: data.channelId ? `<#${data.channelId as string}>` : 'Desconocido',
                        inline: true,
                    },
                    ...(data.executedBy
                        ? [{ name: 'Eliminada por', value: data.executedBy as string, inline: true }]
                        : []),
                ],
                timestamp: Date.now(),
            };
        }

        case 'AUTOMOD_ACTION': {
            return {
                title: '🤖 AutoMod: acción aplicada',
                description: truncateText((data.matched as string) || 'Contenido sancionado por AutoMod', 500),
                fields: [
                    { name: 'Usuario', value: `${data.tag as string} (${data.userId as string})`, inline: true },
                    { name: 'Canal', value: `<#${data.channelId as string}>`, inline: true },
                    { name: 'Regla', value: (data.rule as string) || 'Filtro automático', inline: true },
                    { name: 'Acción', value: (data.action as string) || 'DELETE', inline: true },
                ],
                thumbnail: data.avatarUrl as string,
                timestamp: Date.now(),
            };
        }

        default: {
            return {
                title: `Evento: ${event}`,
                description: 'Evento sin formato específico.',
                timestamp: Date.now(),
            };
        }
    }
}
