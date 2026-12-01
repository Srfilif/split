/**
 * Usuario económico: saldos y reglas de dinero. Los invariantes lanzan
 * errores con `code` estable (los mensajes legacy se conservan).
 */
import { Entity } from '../../shared/domain/entity.js';
import type { GuildId, UserId } from '../../shared/domain/types.js';
import { InsufficientFundsError } from './economy-errors.js';

export interface EconomyUserProps {
    guildId: GuildId;
    userId: UserId;
    cash: number;
    bank: number;
    totalEarned: number;
    totalSpent: number;
    dailyStreak: number;
    lastDailyAt: Date | null;
    lastWorkAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export class EconomyUser extends Entity<number, EconomyUserProps> {
    private constructor(id: number, props: EconomyUserProps) {
        super(id, { ...props });
    }

    public static reconstitute(id: number, props: EconomyUserProps): EconomyUser {
        return new EconomyUser(id, props);
    }

    public get guildId(): GuildId {
        return this.props.guildId;
    }

    public get userId(): UserId {
        return this.props.userId;
    }

    public get cash(): number {
        return this.props.cash;
    }

    public get bank(): number {
        return this.props.bank;
    }

    public get totalEarned(): number {
        return this.props.totalEarned;
    }

    public get totalSpent(): number {
        return this.props.totalSpent;
    }

    public get dailyStreak(): number {
        return this.props.dailyStreak;
    }

    public get lastDailyAt(): Date | null {
        return this.props.lastDailyAt;
    }

    public get lastWorkAt(): Date | null {
        return this.props.lastWorkAt;
    }

    public netWorth(): number {
        return this.props.cash + this.props.bank;
    }

    public canAfford(amount: number): boolean {
        return this.props.cash >= amount;
    }

    /** Suma neta (puede ser negativa si hay fondos). Lanza si queda en rojo. */
    public applyCashDelta(delta: number): void {
        if (this.props.cash + delta < 0) throw new InsufficientFundsError();
        this.props.cash += delta;
        if (delta > 0) this.props.totalEarned += delta;
    }

    /** Suma neta al banco. Lanza si queda en rojo. */
    public applyBankDelta(delta: number): void {
        if (this.props.bank + delta < 0) throw new InsufficientFundsError();
        this.props.bank += delta;
    }

    public recordDaily(streak: number, amount: number, now: Date): void {
        this.props.cash += amount;
        this.props.totalEarned += amount;
        this.props.dailyStreak = streak;
        this.props.lastDailyAt = now;
    }

    public recordWork(amount: number, now: Date): void {
        this.props.cash += amount;
        this.props.totalEarned += amount;
        this.props.lastWorkAt = now;
    }

    public recordSpent(amount: number): void {
        this.props.totalSpent += amount;
    }

    public reset(): void {
        this.props.cash = 0;
        this.props.bank = 0;
        this.props.dailyStreak = 0;
    }

    public snapshot(): EconomyUserProps {
        return { ...this.props };
    }
}
