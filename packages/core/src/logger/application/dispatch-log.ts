/**
 * Resolución de destino: ¿a dónde (y cómo) se envía este evento?
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { LoggerDispatchSource } from '../domain/ports.js';

export interface DispatchInput {
    guildId: string;
    event: string;
}

export type DispatchResult =
    | { dispatch: true; channelId: string; useEmbed: boolean; color: string | null }
    | { dispatch: false };

export class DispatchLogUseCase implements UseCase<DispatchInput, DispatchResult> {
    private readonly source: LoggerDispatchSource;

    public constructor(source: LoggerDispatchSource) {
        this.source = source;
    }

    public async execute(input: DispatchInput): Promise<DispatchResult> {
        const settings = await this.source.findSettings(input.guildId);
        if (!settings || !settings.enabled) return { dispatch: false };
        const config = await this.source.getConfig(input.guildId, input.event);
        if (!config || !config.enabled) return { dispatch: false };
        return { dispatch: true, channelId: config.channelId, useEmbed: config.useEmbed, color: config.color };
    }
}
