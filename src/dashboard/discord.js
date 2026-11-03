/**
 * dashboard/discord.js
 * Estructura de servidores (canales/roles) para los selects del dashboard.
 * Prefiere la caché del cliente del bot; si no hay cliente (modo standalone),
 * usa la API REST con el token del bot.
 */

const { DISCORD_API } = require('./auth');

// Tipos de canal útiles para selects: texto, anuncio, categoría
const TEXT_CHANNEL_TYPES = new Set([0, 5]);
const CATEGORY_TYPE = 4;

async function botRest(path, botToken) {
    const res = await fetch(`${DISCORD_API}${path}`, {
        headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) throw new Error(`Discord Bot API ${path} falló (${res.status})`);
    return res.json();
}

function shapeChannel(c) {
    return { id: c.id, name: c.name, type: c.type, parentId: c.parent_id ?? c.parentId ?? null, position: c.position ?? 0 };
}

function shapeRole(r, guildId) {
    return {
        id: r.id,
        name: r.name,
        color: r.color ?? 0,
        position: r.position ?? 0,
        managed: Boolean(r.managed),
        everyone: r.id === guildId,
    };
}

/**
 * ¿Está el bot en este guild?
 */
async function isBotInGuild(guildId, { client, botToken }) {
    if (client?.guilds?.cache?.has(guildId)) return true;
    if (!botToken) return false;
    try {
        await botRest(`/guilds/${guildId}`, botToken);
        return true;
    } catch {
        return false;
    }
}

/**
 * Canales y roles del guild para poblar los selects.
 * @returns {Promise<{channels: Array, categories: Array, roles: Array}>}
 */
async function getGuildStructure(guildId, { client, botToken }) {
    const cached = client?.guilds?.cache?.get(guildId);
    if (cached) {
        const channels = [];
        const categories = [];
        for (const c of cached.channels.cache.values()) {
            if (TEXT_CHANNEL_TYPES.has(c.type)) channels.push(shapeChannel({ id: c.id, name: c.name, type: c.type, parentId: c.parentId, position: c.rawPosition ?? 0 }));
            else if (c.type === CATEGORY_TYPE) categories.push({ id: c.id, name: c.name });
        }
        channels.sort((a, b) => a.position - b.position);
        const roles = [...cached.roles.cache.values()]
            .filter(r => r.id !== guildId && !r.managed)
            .map(r => shapeRole({ id: r.id, name: r.name, color: r.color, position: r.position, managed: r.managed }, guildId))
            .sort((a, b) => b.position - a.position);
        return { channels, categories, roles };
    }

    if (!botToken) return { channels: [], categories: [], roles: [] };
    const [rawChannels, rawRoles] = await Promise.all([
        botRest(`/guilds/${guildId}/channels`, botToken),
        botRest(`/guilds/${guildId}/roles`, botToken),
    ]);
    const channels = rawChannels.filter(c => TEXT_CHANNEL_TYPES.has(c.type)).map(shapeChannel)
        .sort((a, b) => a.position - b.position);
    const categories = rawChannels.filter(c => c.type === CATEGORY_TYPE).map(c => ({ id: c.id, name: c.name }));
    const roles = rawRoles.filter(r => r.id !== guildId && !r.managed)
        .map(r => shapeRole(r, guildId)).sort((a, b) => b.position - a.position);
    return { channels, categories, roles };
}

module.exports = { isBotInGuild, getGuildStructure, TEXT_CHANNEL_TYPES };
