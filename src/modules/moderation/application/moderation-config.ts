/**
 * Actualiza la configuración de moderación. Los invariantes
 * los valida la propia entidad.
 */
import type { UseCase } from '../../../shared/application/use-case.js';
import { asGuildId } from '../../../shared/domain/types.js';
import type { ModerationConfig, ModerationConfigPatch } from '../domain/moderation-config.js';
import type { ModerationConfigRepository } from '../domain/ports.js';

export interface UpdateModerationConfigInput {
    guildId: string;
    patch: ModerationConfigPatch;
}

export class UpdateModerationConfigUseCase
    implements UseCase<UpdateModerationConfigInput, ModerationConfig>
{
    private readonly configs: ModerationConfigRepository;

    public constructor(configs: ModerationConfigRepository) {
        this.configs = configs;
    }

    public async execute(input: UpdateModerationConfigInput): Promise<ModerationConfig> {
        const config = await this.configs.getOrCreate(asGuildId(input.guildId));
        config.update(input.patch);
        return this.configs.save(config);
    }
}
