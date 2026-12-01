/**
 * Puertos del contexto de logger.
 */

export interface DispatchConfig {
    channelId: string;
    enabled: boolean;
    useEmbed: boolean;
    color: string;
}

export interface DispatchSettings {
    enabled: boolean;
}

/** Fuente mínima para resolver destinos (la implementa el settings store). */
export interface LoggerDispatchSource {
    findSettings(guildId: string): Promise<DispatchSettings | null>;
    getConfig(guildId: string, event: string): Promise<DispatchConfig | null>;
}
