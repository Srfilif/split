import { Inject, Injectable } from '@nestjs/common';
import { InvariantViolationError } from '@split/core';
import type { ModerationConfig } from '@split/core';
import { ModerationConfigFinder, UpdateModerationConfigUseCase } from '@split/core';
import { moderationReadSchema } from '@split/contracts';
import type { ModerationRead, ModerationWrite } from '@split/contracts';
import { ValidationException } from '../../common/http/api-exceptions.js';
import type { ModuleHandler } from '../module-registry.js';

export const MODERATION_CONFIG_REPO = Symbol('MODERATION_CONFIG_REPO');

@Injectable()
export class ModerationService implements ModuleHandler {
    private readonly finder: ModerationConfigFinder;
    private readonly updateConfig: UpdateModerationConfigUseCase;

    public constructor(
        @Inject(ModerationConfigFinder) finder: ModerationConfigFinder,
        @Inject(UpdateModerationConfigUseCase) updateConfig: UpdateModerationConfigUseCase,
    ) {
        this.finder = finder;
        this.updateConfig = updateConfig;
    }

    public async read(guildId: string): Promise<ModerationRead> {
        const config = await this.finder.get(guildId);
        return ModerationService.toRead(config);
    }

    public async write(guildId: string, patch: ModerationWrite): Promise<ModerationRead> {
        try {
            const config = await this.updateConfig.execute({
                guildId,
                patch: {
                    warnLimit: patch.warnLimit,
                    autoAction: patch.autoAction,
                    autoDuration: patch.autoDuration,
                },
            });
            return ModerationService.toRead(config);
        } catch (error) {
            if (error instanceof InvariantViolationError) {
                throw new ValidationException([{ path: '', message: error.message }], error.message);
            }
            throw error;
        }
    }

    private static toRead(config: ModerationConfig): ModerationRead {
        return moderationReadSchema.parse({
            warnLimit: config.warnLimit,
            autoAction: config.autoAction,
            autoDuration: config.autoDuration ?? 600,
        });
    }
}
