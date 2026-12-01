const economyRepository = require('../repositories/economyRepository');
const Logger = require('../utils/logger');

// Ventana para reclamar el daily manteniendo la racha (24h + gracia de 12h)
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const STREAK_GRACE_MS = 12 * 60 * 60 * 1000;

/** Frases de trabajo para variedad visual */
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

class EconomyService {
    constructor() {
        this.client = null;
    }

    setClient(client) {
        this.client = client;
    }

    // ─────────────────────────────────────────
    // HELPERS
    // ─────────────────────────────────────────

    fmt(settings, amount) {
        return `${settings.currencyEmoji} **${amount.toLocaleString()} ${settings.currencyName}**`;
    }

    async getSettings(guildId) {
        return economyRepository.getSettings(guildId);
    }

    async isEconomyEnabled(guildId) {
        const settings = await economyRepository.getSettings(guildId);
        return settings.enabled ? settings : null;
    }

    /**
     * Info completa para /bal: usuario + posición en el ranking.
     */
    async getBalance(guildId, userId) {
        const [settings, user] = await Promise.all([
            economyRepository.getSettings(guildId),
            economyRepository.getOrCreateUser(guildId, userId),
        ]);

        const richer = await economyRepository.prisma.economyUser.count({
            where: {
                guildId,
                OR: [
                    { bank: { gt: user.bank } },
                    { bank: user.bank, cash: { gt: user.cash } },
                ],
            },
        });

        return {
            settings,
            user,
            rank: richer + 1,
            netWorth: user.cash + user.bank,
        };
    }

    // ─────────────────────────────────────────
    // DAILY (con streak)
    // ─────────────────────────────────────────

    /**
     * Reclama la recompensa diaria con racha.
     * @returns resultado o { error } con la clave del mensaje
     */
    async claimDaily(guildId, userId) {
        const settings = await economyRepository.getSettings(guildId);
        const now = Date.now();

        const user = await economyRepository.getOrCreateUser(guildId, userId);

        if (user.lastDailyAt) {
            const elapsed = now - user.lastDailyAt.getTime();
            if (elapsed < DAILY_COOLDOWN_MS) {
                return {
                    error: 'EN_COOLDOWN',
                    nextClaim: user.lastDailyAt.getTime() + DAILY_COOLDOWN_MS,
                };
            }
        }

        // ¿Mantiene la racha? Solo si reclamó entre 24h y 36h atrás.
        let streak = 1;
        if (user.lastDailyAt) {
            const elapsed = now - user.lastDailyAt.getTime();
            if (elapsed <= DAILY_COOLDOWN_MS + STREAK_GRACE_MS) {
                streak = user.dailyStreak + 1;
            }
        }

        const bonus = Math.min((streak - 1) * settings.dailyStreakBonus, settings.dailyMaxBonus);
        const amount = settings.dailyBase + bonus;

        const updated = await economyRepository.updateUser(guildId, userId, {
            cash: { increment: amount },
            totalEarned: { increment: amount },
            dailyStreak: streak,
            lastDailyAt: new Date(now),
        });

        await economyRepository.logTransaction({
            guildId, type: 'DAILY', amount, toUserId: userId,
            reason: `Racha ${streak}`,
        });

        return { settings, user: updated, amount, streak, bonus };
    }

    // ─────────────────────────────────────────
    // WORK
    // ─────────────────────────────────────────

    async work(guildId, userId) {
        const settings = await economyRepository.getSettings(guildId);
        const now = Date.now();
        const cooldownMs = settings.workCooldown * 1000;

        const user = await economyRepository.getOrCreateUser(guildId, userId);

        if (user.lastWorkAt) {
            const elapsed = now - user.lastWorkAt.getTime();
            if (elapsed < cooldownMs) {
                return { error: 'EN_COOLDOWN', nextWork: user.lastWorkAt.getTime() + cooldownMs };
            }
        }

        const amount = settings.workMin + Math.floor(Math.random() * (settings.workMax - settings.workMin + 1));
        const phrase = WORK_PHRASES[Math.floor(Math.random() * WORK_PHRASES.length)];

        const updated = await economyRepository.updateUser(guildId, userId, {
            cash: { increment: amount },
            totalEarned: { increment: amount },
            lastWorkAt: new Date(now),
        });

        await economyRepository.logTransaction({
            guildId, type: 'WORK', amount, toUserId: userId,
        });

        return { settings, user: updated, amount, phrase };
    }

    // ─────────────────────────────────────────
    // PAY (transferencia entre usuarios)
    // ─────────────────────────────────────────

    /**
     * Transfiere dinero de un usuario a otro (atómico).
     * @returns {Promise<{from, to, amount}|{error: string}>}
     */
    async pay(guildId, fromUserId, toUserId, amount) {
        const settings = await economyRepository.getSettings(guildId);

        if (fromUserId === toUserId) return { error: 'A_SI_MISMO' };
        if (!Number.isInteger(amount) || amount <= 0) return { error: 'CANTIDAD_INVALIDA' };

        try {
            await economyRepository.transferCash(guildId, fromUserId, toUserId, amount);
        } catch (err) {
            if (err.code === 'FONDOS_INSUFICIENTES') return { error: 'FONDOS_INSUFICIENTES' };
            throw err;
        }

        await economyRepository.logTransaction({
            guildId, type: 'PAY', amount, fromUserId, toUserId,
        });

        return { settings };
    }

    // ─────────────────────────────────────────
    // BANK
    // ─────────────────────────────────────────

    /**
     * Deposita o retira del banco (amount negativo = retiro).
     */
    async bankMove(guildId, userId, amount) {
        if (!Number.isInteger(amount) || amount === 0) return { error: 'CANTIDAD_INVALIDA' };

        const user = await economyRepository.getOrCreateUser(guildId, userId);

        if (amount > 0 && user.cash < amount) return { error: 'FONDOS_INSUFICIENTES' };
        if (amount < 0 && user.bank < -amount) return { error: 'BANCO_INSUFICIENTE' };

        const updated = await economyRepository.updateUser(guildId, userId, {
            cash: { decrement: amount }, // negativo incrementa cash
            bank: { increment: amount }, // positivo incrementa bank
        });

        await economyRepository.logTransaction({
            guildId, type: 'BANK', amount: Math.abs(amount), toUserId: userId,
            reason: amount > 0 ? 'Depósito' : 'Retiro',
        });

        return { user: updated, amount };
    }

    // ─────────────────────────────────────────
    // LEADERBOARD
    // ─────────────────────────────────────────

    async getLeaderboard(guildId, page = 1) {
        return economyRepository.getLeaderboard(guildId, page, 10);
    }

    // ─────────────────────────────────────────
    // SHOP
    // ─────────────────────────────────────────

    async getShop(guildId) {
        const [settings, items] = await Promise.all([
            economyRepository.getSettings(guildId),
            economyRepository.getItems(guildId, true),
        ]);
        return { settings, items };
    }

    /**
     * Compra un item y, si tiene rol asignado, lo otorga al comprador.
     */
    async purchase(guildId, userId, itemId, member) {
        const settings = await economyRepository.getSettings(guildId);
        const result = await economyRepository.purchaseItem(guildId, userId, itemId, settings);

        // Otorgar rol si el item lo tiene
        if (result.item.roleId && member) {
            const role = await member.guild.roles.fetch(result.item.roleId).catch(() => null);
            if (role) {
                if (role.managed || role.id === member.guild.id) {
                    Logger.warn(`[economy] Item ${itemId}: rol no asignable (managed/everyone)`);
                } else if (member.roles.cache.has(role.id)) {
                    Logger.info(`[economy] ${member.user.tag} ya tenía el rol del item ${itemId}`);
                } else {
                    await member.roles.add(role, 'Compra en la tienda').catch((err) =>
                        Logger.error(`[economy] No se pudo otorgar rol del item ${itemId}: ${err.message}`),
                    );
                }
            } else {
                Logger.warn(`[economy] Item ${itemId}: rol ${result.item.roleId} no existe`);
            }
        }

        await economyRepository.logTransaction({
            guildId, type: 'SHOP', amount: -result.item.price, fromUserId: userId,
            reason: result.item.name,
        });

        return { settings, ...result };
    }

    // ─────────────────────────────────────────
    // ADMIN
    // ─────────────────────────────────────────

    /**
     * Da o quita dinero (admin). Usa transacción registrada.
     */
    async adminAdjust(guildId, executorId, targetUserId, amount, reason = null) {
        if (!Number.isInteger(amount) || amount === 0) return { error: 'CANTIDAD_INVALIDA' };

        const settings = await economyRepository.getSettings(guildId);
        const user = await economyRepository.getOrCreateUser(guildId, targetUserId);

        if (amount > 0) {
            await economyRepository.updateUser(guildId, targetUserId, {
                cash: { increment: amount },
                totalEarned: { increment: amount },
            });
        } else {
            if (user.cash + amount < 0) return { error: 'FONDOS_INSUFICIENTES' };
            await economyRepository.updateUser(guildId, targetUserId, {
                cash: { decrement: -amount },
            });
        }

        await economyRepository.logTransaction({
            guildId,
            type: 'ADMIN',
            amount: Math.abs(amount),
            fromUserId: amount < 0 ? targetUserId : null,
            toUserId: amount > 0 ? targetUserId : null,
            reason: reason ?? `Admin ${executorId}`,
        });

        return { settings, user: await economyRepository.getUser(guildId, targetUserId) };
    }

    /**
     * Resetea el balance de un usuario a 0.
     */
    async adminReset(guildId, targetUserId) {
        await economyRepository.getOrCreateUser(guildId, targetUserId);
        return economyRepository.updateUser(guildId, targetUserId, {
            cash: 0, bank: 0, dailyStreak: 0,
        });
    }

    // ─────────────────────────────────────────
    // FORMATEO DE TIEMPO
    // ─────────────────────────────────────────

    formatTimeLeft(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        if (h > 0) return `${h}h ${m}m`;
        if (m > 0) return `${m}m ${s}s`;
        return `${s}s`;
    }
}

module.exports = new EconomyService();
