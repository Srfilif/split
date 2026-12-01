/**
 * Baneo temporal pendiente de expiración.
 */
import { Entity } from '../../../shared/domain/entity.js';
import type { GuildId, UserId } from '../../../shared/domain/types.js';

export interface TempBanProps {
    guildId: GuildId;
    userId: UserId;
    moderatorId: UserId;
    reason: string | null;
    expiresAt: Date;
    completed: boolean;
    createdAt: Date;
}

export interface NewTempBanProps {
    guildId: GuildId;
    userId: UserId;
    moderatorId: UserId;
    reason: string | null;
    expiresAt: Date;
}

export class TempBan extends Entity<number, TempBanProps> {
    private constructor(id: number, props: TempBanProps) {
        super(id, props);
    }

    public static reconstitute(id: number, props: TempBanProps): TempBan {
        return new TempBan(id, props);
    }

    public get guildId(): GuildId {
        return this.props.guildId;
    }

    public get userId(): UserId {
        return this.props.userId;
    }

    public get moderatorId(): UserId {
        return this.props.moderatorId;
    }

    public get reason(): string | null {
        return this.props.reason;
    }

    public get expiresAt(): Date {
        return this.props.expiresAt;
    }

    public get isCompleted(): boolean {
        return this.props.completed;
    }

    public get createdAt(): Date {
        return this.props.createdAt;
    }

    public isExpired(now: Date): boolean {
        return this.props.expiresAt.getTime() <= now.getTime();
    }

    public complete(): void {
        this.props.completed = true;
    }
}
