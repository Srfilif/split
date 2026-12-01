/**
 * Fachada de economía: conserva la API legacy delegando en los casos
 * de uso de @split/core. El I/O de Discord (roles) queda aquí.
 */
import { createEconomyModule, formatMoney, formatTimeLeft } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

// Frases de trabajo para variedad visual (presentación).
const WORK_PHRASES = [
    'repartiste periódicos',
    'trabajaste en la tienda',
    'arreglaste las computadoras del server',
    'cuidaste las mascotas del vecino',
    'vendiste limonada',
    'modelaste 3D para un cliente',
    'moderaste un server caótico',
    'hiciste una entrega urgente',
];

let mod: any = null;

function ctx() {
    if (!mod) mod = createEconomyModule({ prisma: db.getPrisma() });
    return mod;
}

class EconomyService {
    client!: any;

    constructor() {
        this.client = null;
    }

    setClient(client) {
        this.client = client;
    }

    // ── Formato ──────────────────────────────────

    fmt(settings, amount) {
        return formatMoney(settings.currencyEmoji, settings.currencyName, amount);
    }

    formatTimeLeft(ms) {
        return formatTimeLeft(ms);
    }

    // ── Settings ─────────────────────────────────

    async getSettings(guildId) {
        return ctx().settings.getSettings(guildId);
    }

    async updateSettings(guildId, data) {
        return ctx().settings.updateSettings(guildId, data);
    }

    async isEconomyEnabled(guildId) {
        const settings = await ctx().settings.getSettings(guildId);
        return settings.enabled ? settings : null;
    }

    // ── Consultas ────────────────────────────────

    async getBalance(guildId, userId) {
        return ctx().finder.getBalance(guildId, userId);
    }

    async getLeaderboard(guildId, page = 1) {
        return ctx().finder.getLeaderboard(guildId, page);
    }

    async getShop(guildId) {
        return ctx().finder.getShop(guildId);
    }

    // ── Daily / work / pay / bank ────────────────

    async claimDaily(guildId, userId) {
        return ctx().claimDaily.execute({ guildId, userId });
    }

    async work(guildId, userId) {
        const result = await ctx().work.execute({ guildId, userId });
        if (result.error) return result;
        const phrase = WORK_PHRASES[Math.floor(Math.random() * WORK_PHRASES.length)];
        return { ...result, phrase };
    }

    async pay(guildId, fromUserId, toUserId, amount) {
        return ctx().pay.execute({ guildId, fromUserId, toUserId, amount });
    }

    async bankMove(guildId, userId, amount) {
        return ctx().bankMove.execute({ guildId, userId, amount });
    }

    // ── Tienda ───────────────────────────────────

    async purchase(guildId, userId, itemId, member) {
        const result = await ctx().purchase.execute({ guildId, userId, itemId });

        // Otorgar rol si el item lo tiene
        if (result.item.roleId && member) {
            const role = await member.guild.roles.fetch(result.item.roleId).catch(() => null);
            if (role) {
                if (role.managed || role.id === member.guild.id) {
                    Logger.warn(`[economy] Item ${itemId}: rol no asignable (managed/everyone)`);
                } else if (member.roles.cache.has(role.id)) {
                    Logger.info(`[economy] ${member.user.tag} ya tenía el rol del item ${itemId}`);
                } else {
                    await member.roles
                        .add(role, 'Compra en la tienda')
                        .catch((err) =>
                            Logger.error(`[economy] No se pudo otorgar rol del item ${itemId}: ${err.message}`),
                        );
                }
            } else {
                Logger.warn(`[economy] Item ${itemId}: rol ${result.item.roleId} no existe`);
            }
        }

        return result;
    }

    async createItem(data) {
        return ctx().settings.createItem(data.guildId, {
            name: data.name,
            description: data.description ?? null,
            price: data.price,
            roleId: data.roleId ?? null,
            stock: data.stock ?? null,
            available: true,
        });
    }

    async deleteItem(guildId, itemId) {
        return ctx().settings.deleteItem(guildId, itemId);
    }

    async getItems(guildId, onlyAvailable = false) {
        return ctx().settings.listItems(guildId, onlyAvailable);
    }

    async getItem(guildId, itemId) {
        return ctx().settings.getItem(guildId, itemId);
    }

    async updateItem(guildId, itemId, data) {
        // El legacy devolvía el BatchPayload de Prisma; ningún llamador lo usa.
        await ctx().settings.updateItem(guildId, itemId, data);
    }

    // ── Admin ────────────────────────────────────

    async adminAdjust(guildId, executorId, targetUserId, amount, reason = null) {
        return ctx().adminAdjust.execute({ guildId, executorId, targetUserId, amount, reason });
    }

    async adminReset(guildId, targetUserId) {
        return ctx().adminReset.execute({ guildId, targetUserId });
    }
}

export default new EconomyService();
