/**
 * Casos de uso de economía. Devuelven las mismas formas que el legacy
 * para que la presentación no cambie.
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { IClock } from '../../shared/application/ports.js';
import { asGuildId, asUserId } from '../../shared/domain/types.js';
import type { EconomySettingsData, EconomySettingsStore } from '../../settings/economy.store.js';
import { InsufficientFundsError } from '../domain/economy-errors.js';
import { checkWorkCooldown, isValidAmount, planDailyClaim, rollWorkPayment } from '../domain/economy-rules.js';
import type { EconomyShopRepository, EconomyTransactionLog, EconomyUserRepository } from '../domain/ports.js';
import { userToLegacyDto } from './dtos.js';
import type { LegacyEconomyUserDto } from './dtos.js';

export interface DailyResult {
    settings: EconomySettingsData;
    user: LegacyEconomyUserDto;
    amount: number;
    streak: number;
    bonus: number;
}

export class ClaimDailyUseCase implements UseCase<
    { guildId: string; userId: string },
    DailyResult | { error: string; nextClaim?: number }
> {
    private readonly users: EconomyUserRepository;
    private readonly settings: EconomySettingsStore;
    private readonly txlog: EconomyTransactionLog;
    private readonly clock: IClock;

    public constructor(
        users: EconomyUserRepository,
        settings: EconomySettingsStore,
        txlog: EconomyTransactionLog,
        clock: IClock,
    ) {
        this.users = users;
        this.settings = settings;
        this.txlog = txlog;
        this.clock = clock;
    }

    public async execute(input: {
        guildId: string;
        userId: string;
    }): Promise<DailyResult | { error: string; nextClaim?: number }> {
        const guildId = asGuildId(input.guildId);
        const userId = asUserId(input.userId);
        const settings = await this.settings.getSettings(input.guildId);
        const user = await this.users.getOrCreate(guildId, userId);
        const now = this.clock.now().getTime();
        const decision = planDailyClaim({
            lastDailyAt: user.lastDailyAt,
            dailyStreak: user.dailyStreak,
            settings,
            now,
        });
        if (!decision.eligible) {
            return { error: 'EN_COOLDOWN', nextClaim: decision.nextClaim };
        }
        const updated = await this.users.applyDelta(guildId, userId, {
            cash: decision.amount,
            totalEarned: decision.amount,
            dailyStreak: decision.streak,
            lastDailyAt: new Date(now),
        });
        await this.txlog.log({
            guildId,
            type: 'DAILY',
            amount: decision.amount,
            toUserId: userId,
            reason: `Racha ${decision.streak}`,
        });
        return {
            settings,
            user: userToLegacyDto(updated),
            amount: decision.amount,
            streak: decision.streak,
            bonus: decision.bonus,
        };
    }
}

export interface WorkResult {
    settings: EconomySettingsData;
    user: LegacyEconomyUserDto;
    amount: number;
}

export class WorkUseCase implements UseCase<
    { guildId: string; userId: string },
    WorkResult | { error: string; nextWork?: number }
> {
    private readonly users: EconomyUserRepository;
    private readonly settings: EconomySettingsStore;
    private readonly txlog: EconomyTransactionLog;
    private readonly clock: IClock;
    private readonly random: () => number;

    public constructor(
        users: EconomyUserRepository,
        settings: EconomySettingsStore,
        txlog: EconomyTransactionLog,
        clock: IClock,
        random: () => number = Math.random,
    ) {
        this.users = users;
        this.settings = settings;
        this.txlog = txlog;
        this.clock = clock;
        this.random = random;
    }

    public async execute(input: {
        guildId: string;
        userId: string;
    }): Promise<WorkResult | { error: string; nextWork?: number }> {
        const guildId = asGuildId(input.guildId);
        const userId = asUserId(input.userId);
        const settings = await this.settings.getSettings(input.guildId);
        const now = this.clock.now().getTime();
        const user = await this.users.getOrCreate(guildId, userId);
        const cooldown = checkWorkCooldown(user.lastWorkAt, settings.workCooldown, now);
        if (!cooldown.ready) {
            return { error: 'EN_COOLDOWN', nextWork: cooldown.nextWork };
        }
        const amount = rollWorkPayment(settings.workMin, settings.workMax, this.random);
        const updated = await this.users.applyDelta(guildId, userId, {
            cash: amount,
            totalEarned: amount,
            lastWorkAt: new Date(now),
        });
        await this.txlog.log({ guildId, type: 'WORK', amount, toUserId: userId });
        return { settings, user: userToLegacyDto(updated), amount };
    }
}

export class PayUseCase implements UseCase<
    { guildId: string; fromUserId: string; toUserId: string; amount: number },
    { settings: EconomySettingsData } | { error: string }
> {
    private readonly users: EconomyUserRepository;
    private readonly settings: EconomySettingsStore;
    private readonly txlog: EconomyTransactionLog;

    public constructor(users: EconomyUserRepository, settings: EconomySettingsStore, txlog: EconomyTransactionLog) {
        this.users = users;
        this.settings = settings;
        this.txlog = txlog;
    }

    public async execute(input: {
        guildId: string;
        fromUserId: string;
        toUserId: string;
        amount: number;
    }): Promise<{ settings: EconomySettingsData } | { error: string }> {
        const settings = await this.settings.getSettings(input.guildId);
        if (input.fromUserId === input.toUserId) return { error: 'A_SI_MISMO' };
        if (!isValidAmount(input.amount)) return { error: 'CANTIDAD_INVALIDA' };
        try {
            await this.users.transferCash(
                asGuildId(input.guildId),
                asUserId(input.fromUserId),
                asUserId(input.toUserId),
                input.amount,
            );
        } catch (error) {
            if (error instanceof InsufficientFundsError) return { error: 'FONDOS_INSUFICIENTES' };
            throw error;
        }
        await this.txlog.log({
            guildId: asGuildId(input.guildId),
            type: 'PAY',
            amount: input.amount,
            fromUserId: asUserId(input.fromUserId),
            toUserId: asUserId(input.toUserId),
        });
        return { settings };
    }
}

export interface BankMoveResult {
    user: LegacyEconomyUserDto;
    amount: number;
}

export class BankMoveUseCase implements UseCase<
    { guildId: string; userId: string; amount: number },
    BankMoveResult | { error: string }
> {
    private readonly users: EconomyUserRepository;
    private readonly txlog: EconomyTransactionLog;

    public constructor(users: EconomyUserRepository, txlog: EconomyTransactionLog) {
        this.users = users;
        this.txlog = txlog;
    }

    public async execute(input: {
        guildId: string;
        userId: string;
        amount: number;
    }): Promise<BankMoveResult | { error: string }> {
        const { guildId, userId, amount } = input;
        if (!Number.isInteger(amount) || amount === 0) return { error: 'CANTIDAD_INVALIDA' };
        const user = await this.users.getOrCreate(asGuildId(guildId), asUserId(userId));
        if (amount > 0 && user.cash < amount) return { error: 'FONDOS_INSUFICIENTES' };
        if (amount < 0 && user.bank < -amount) return { error: 'BANCO_INSUFICIENTE' };
        const updated = await this.users.applyDelta(asGuildId(guildId), asUserId(userId), {
            cash: -amount,
            bank: amount,
        });
        await this.txlog.log({
            guildId: asGuildId(guildId),
            type: 'BANK',
            amount: Math.abs(amount),
            toUserId: asUserId(userId),
            reason: amount > 0 ? 'Depósito' : 'Retiro',
        });
        return { user: userToLegacyDto(updated), amount };
    }
}

export interface PurchaseItemResult {
    settings: EconomySettingsData;
    item: {
        id: number;
        name: string;
        description: string | null;
        price: number;
        roleId: string | null;
        stock: number | null;
        available: boolean;
        purchases: number;
    };
    user: LegacyEconomyUserDto;
}

export class PurchaseItemUseCase implements UseCase<
    { guildId: string; userId: string; itemId: number },
    PurchaseItemResult
> {
    private readonly shop: EconomyShopRepository;
    private readonly settings: EconomySettingsStore;
    private readonly txlog: EconomyTransactionLog;

    public constructor(shop: EconomyShopRepository, settings: EconomySettingsStore, txlog: EconomyTransactionLog) {
        this.shop = shop;
        this.settings = settings;
        this.txlog = txlog;
    }

    public async execute(input: { guildId: string; userId: string; itemId: number }): Promise<PurchaseItemResult> {
        const settings = await this.settings.getSettings(input.guildId);
        const result = await this.shop.purchase(
            asGuildId(input.guildId),
            asUserId(input.userId),
            input.itemId,
            settings.startBalance,
        );
        await this.txlog.log({
            guildId: asGuildId(input.guildId),
            type: 'SHOP',
            amount: -result.item.price,
            fromUserId: asUserId(input.userId),
            reason: result.item.name,
        });
        return { settings, item: result.item, user: userToLegacyDto(result.user) };
    }
}

export interface AdminAdjustResult {
    settings: EconomySettingsData;
    user: LegacyEconomyUserDto;
}

export class AdminAdjustUseCase implements UseCase<
    { guildId: string; executorId: string; targetUserId: string; amount: number; reason?: string | null },
    AdminAdjustResult | { error: string }
> {
    private readonly users: EconomyUserRepository;
    private readonly settings: EconomySettingsStore;
    private readonly txlog: EconomyTransactionLog;

    public constructor(users: EconomyUserRepository, settings: EconomySettingsStore, txlog: EconomyTransactionLog) {
        this.users = users;
        this.settings = settings;
        this.txlog = txlog;
    }

    public async execute(input: {
        guildId: string;
        executorId: string;
        targetUserId: string;
        amount: number;
        reason?: string | null;
    }): Promise<AdminAdjustResult | { error: string }> {
        const { guildId, executorId, targetUserId, amount } = input;
        if (!Number.isInteger(amount) || amount === 0) return { error: 'CANTIDAD_INVALIDA' };
        const settings = await this.settings.getSettings(guildId);
        const user = await this.users.getOrCreate(asGuildId(guildId), asUserId(targetUserId));
        let updated;
        if (amount > 0) {
            updated = await this.users.applyDelta(asGuildId(guildId), asUserId(targetUserId), {
                cash: amount,
                totalEarned: amount,
            });
        } else {
            if (user.cash + amount < 0) return { error: 'FONDOS_INSUFICIENTES' };
            updated = await this.users.applyDelta(asGuildId(guildId), asUserId(targetUserId), { cash: amount });
        }
        await this.txlog.log({
            guildId: asGuildId(guildId),
            type: 'ADMIN',
            amount: Math.abs(amount),
            fromUserId: amount < 0 ? asUserId(targetUserId) : null,
            toUserId: amount > 0 ? asUserId(targetUserId) : null,
            reason: input.reason ?? `Admin ${executorId}`,
        });
        return { settings, user: userToLegacyDto(updated) };
    }
}

export class AdminResetUseCase implements UseCase<{ guildId: string; targetUserId: string }, LegacyEconomyUserDto> {
    private readonly users: EconomyUserRepository;

    public constructor(users: EconomyUserRepository) {
        this.users = users;
    }

    public async execute(input: { guildId: string; targetUserId: string }): Promise<LegacyEconomyUserDto> {
        await this.users.getOrCreate(asGuildId(input.guildId), asUserId(input.targetUserId));
        const updated = await this.users.overwrite(asGuildId(input.guildId), asUserId(input.targetUserId), {
            cash: 0,
            bank: 0,
            dailyStreak: 0,
        });
        return userToLegacyDto(updated);
    }
}
