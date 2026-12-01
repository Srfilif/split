/**
 * Caso de moderación: registro inmutable de una sanción.
 * La numeración correlativa la asigna el repositorio en transacción.
 */
import { Entity } from '../../../shared/domain/entity.js';
import type { CaseNumber } from './case-number.js';
import type { Reason } from './reason.js';
import type { ChannelId, GuildId, UserId } from '../../../shared/domain/types.js';
import type { ModerationAction, ModerationSource } from './case-kinds.js';

export interface ModerationCaseProps {
    guildId: GuildId;
    caseNumber: CaseNumber;
    userId: UserId;
    executorId: UserId | null;
    action: ModerationAction;
    source: ModerationSource;
    reason: Reason;
    channelId: ChannelId | null;
    metadata: Record<string, unknown> | null;
    createdAt: Date;
    updatedAt: Date;
}

/** Datos para crear un caso (sin id, número ni fechas: los asigna persistencia). */
export interface NewModerationCaseProps {
    guildId: GuildId;
    userId: UserId;
    executorId: UserId | null;
    action: ModerationAction;
    source: ModerationSource;
    reason: Reason;
    channelId: ChannelId | null;
    metadata: Record<string, unknown> | null;
}

export class ModerationCase extends Entity<number, ModerationCaseProps> {
    private constructor(id: number, props: ModerationCaseProps) {
        super(id, props);
    }

    public static reconstitute(id: number, props: ModerationCaseProps): ModerationCase {
        return new ModerationCase(id, props);
    }

    public get guildId(): GuildId {
        return this.props.guildId;
    }

    public get caseNumber(): CaseNumber {
        return this.props.caseNumber;
    }

    public get userId(): UserId {
        return this.props.userId;
    }

    public get executorId(): UserId | null {
        return this.props.executorId;
    }

    public get action(): ModerationAction {
        return this.props.action;
    }

    public get source(): ModerationSource {
        return this.props.source;
    }

    public get reason(): Reason {
        return this.props.reason;
    }

    public get channelId(): ChannelId | null {
        return this.props.channelId;
    }

    public get metadata(): Record<string, unknown> | null {
        return this.props.metadata;
    }

    public get createdAt(): Date {
        return this.props.createdAt;
    }

    public get updatedAt(): Date {
        return this.props.updatedAt;
    }

    public isWarn(): boolean {
        return this.action === 'WARN';
    }
}
