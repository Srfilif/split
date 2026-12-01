/**
 * Warning activo/inactivo vinculado a un caso WARN.
 */
import { Entity } from '../../../shared/domain/entity.js';
import type { GuildId, UserId } from '../../../shared/domain/types.js';

export interface WarningProps {
    caseId: number;
    guildId: GuildId;
    userId: UserId;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export class Warning extends Entity<number, WarningProps> {
    private constructor(id: number, props: WarningProps) {
        super(id, props);
    }

    public static reconstitute(id: number, props: WarningProps): Warning {
        return new Warning(id, props);
    }

    public get caseId(): number {
        return this.props.caseId;
    }

    public get guildId(): GuildId {
        return this.props.guildId;
    }

    public get userId(): UserId {
        return this.props.userId;
    }

    public get isActive(): boolean {
        return this.props.active;
    }

    public get createdAt(): Date {
        return this.props.createdAt;
    }

    public get updatedAt(): Date {
        return this.props.updatedAt;
    }

    /** Desactiva el warning. Idempotente. */
    public deactivate(): void {
        this.props.active = false;
    }
}
