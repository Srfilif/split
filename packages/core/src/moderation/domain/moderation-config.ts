/**
 * Configuración de moderación del servidor: límite de warns
 * y auto-sanción. Los invariantes viven aquí, no en los comandos.
 */
import { Entity } from '../../shared/domain/entity.js';
import { InvariantViolationError } from '../../shared/domain/errors.js';
import type { GuildId } from '../../shared/domain/types.js';
import type { AutoAction } from './case-kinds.js';
import { isAutoAction } from './case-kinds.js';

export interface ModerationConfigProps {
    guildId: GuildId;
    warnLimit: number;
    autoAction: AutoAction;
    autoDuration: number | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface ModerationConfigPatch {
    warnLimit?: number;
    autoAction?: AutoAction;
    autoDuration?: number | null;
}

const WARN_LIMIT_MIN = 1;
const WARN_LIMIT_MAX = 20;
const TIMEOUT_MIN_SECONDS = 60;
const TIMEOUT_MAX_SECONDS = 2419200; // 28 días (tope de Discord)

export class ModerationConfig extends Entity<number, ModerationConfigProps> {
    private constructor(id: number, props: ModerationConfigProps) {
        super(id, props);
    }

    public static reconstitute(id: number, props: ModerationConfigProps): ModerationConfig {
        return new ModerationConfig(id, props);
    }

    public get guildId(): GuildId {
        return this.props.guildId;
    }

    public get warnLimit(): number {
        return this.props.warnLimit;
    }

    public get autoAction(): AutoAction {
        return this.props.autoAction;
    }

    public get autoDuration(): number | null {
        return this.props.autoDuration;
    }

    public get createdAt(): Date {
        return this.props.createdAt;
    }

    public get updatedAt(): Date {
        return this.props.updatedAt;
    }

    public shouldTriggerAutoAction(activeWarnings: number): boolean {
        return activeWarnings >= this.props.warnLimit;
    }

    public update(patch: ModerationConfigPatch): void {
        if (patch.warnLimit !== undefined) {
            if (
                !Number.isInteger(patch.warnLimit) ||
                patch.warnLimit < WARN_LIMIT_MIN ||
                patch.warnLimit > WARN_LIMIT_MAX
            ) {
                throw new InvariantViolationError(`warnLimit debe estar entre ${WARN_LIMIT_MIN} y ${WARN_LIMIT_MAX}`);
            }
            this.props.warnLimit = patch.warnLimit;
        }
        if (patch.autoAction !== undefined) {
            if (!isAutoAction(patch.autoAction)) {
                throw new InvariantViolationError(`autoAction inválida: ${patch.autoAction}`);
            }
            this.props.autoAction = patch.autoAction;
        }
        if (patch.autoDuration !== undefined) {
            if (
                patch.autoDuration !== null &&
                (!Number.isInteger(patch.autoDuration) ||
                    patch.autoDuration < TIMEOUT_MIN_SECONDS ||
                    patch.autoDuration > TIMEOUT_MAX_SECONDS)
            ) {
                throw new InvariantViolationError(
                    `autoDuration debe estar entre ${TIMEOUT_MIN_SECONDS} y ${TIMEOUT_MAX_SECONDS} segundos`,
                );
            }
            this.props.autoDuration = patch.autoDuration;
        }
    }
}
