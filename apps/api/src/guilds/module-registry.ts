import { Inject, Injectable, Logger } from '@nestjs/common';
import { MODULE_IDS, isModuleId } from '@split/contracts';
import type { ModuleId } from '@split/contracts';
import { AutomodService } from './automod/automod.service.js';
import { EconomyService } from './economy/economy.service.js';
import { LevelsService } from './levels/levels.service.js';
import { LoggerSettingsService } from './logger/logger.service.js';
import { ModerationService } from './moderation/moderation.service.js';
import { SuggestionsService } from './suggestions/suggestions.service.js';
import { TicketsService } from './tickets/tickets.service.js';
import { GoodbyeService, WelcomeService } from './welcome/welcome.service.js';

export interface ModuleHandler {
    read(guildId: string): Promise<unknown>;
    write(guildId: string, input: unknown): Promise<unknown>;
}

@Injectable()
export class ModuleRegistry {
    private readonly logger = new Logger(ModuleRegistry.name);
    private readonly handlers: Record<ModuleId, ModuleHandler>;

    public constructor(
        @Inject(WelcomeService) welcome: WelcomeService,
        @Inject(GoodbyeService) goodbye: GoodbyeService,
        @Inject(AutomodService) automod: AutomodService,
        @Inject(LevelsService) levels: LevelsService,
        @Inject(EconomyService) economy: EconomyService,
        @Inject(TicketsService) tickets: TicketsService,
        @Inject(SuggestionsService) suggestions: SuggestionsService,
        @Inject(LoggerSettingsService) logger: LoggerSettingsService,
        @Inject(ModerationService) moderation: ModerationService,
    ) {
        this.handlers = { welcome, goodbye, automod, levels, economy, tickets, suggestions, logger, moderation };
    }

    public get(id: string): ModuleHandler | null {
        if (!isModuleId(id)) return null;
        return this.handlers[id];
    }

    /** Lee los 9 módulos; el que falle devuelve null (como legacy). */
    public async readAll(guildId: string): Promise<Record<ModuleId, unknown>> {
        const entries = await Promise.all(
            MODULE_IDS.map(async (id) => {
                try {
                    return [id, await this.handlers[id].read(guildId)] as const;
                } catch (error) {
                    this.logger.warn(
                        `No se pudo leer ${id} en ${guildId}: ${error instanceof Error ? error.message : String(error)}`,
                    );
                    return [id, null] as const;
                }
            }),
        );
        return Object.fromEntries(entries) as Record<ModuleId, unknown>;
    }
}
