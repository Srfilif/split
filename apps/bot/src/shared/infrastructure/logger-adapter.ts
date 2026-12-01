/**
 * Adaptador del Logger existente al puerto ILogger.
 * Permite que el código nuevo registre sin depender del módulo legacy.
 */
import type { ILogger } from '../application/ports.js';
import LegacyLogger from '../../utils/logger.js';

function formatDetail(detail: unknown): string {
    if (detail === undefined) return '';
    if (detail instanceof Error) return ` ${detail.message}${detail.stack ? `\n${detail.stack}` : ''}`;
    if (typeof detail === 'string') return ` ${detail}`;
    try {
        return ` ${JSON.stringify(detail)}`;
    } catch {
        return ' [no serializable]';
    }
}

export class LoggerAdapter implements ILogger {
    public debug(message: string): void {
        LegacyLogger.debug(message);
    }

    public info(message: string): void {
        LegacyLogger.info(message);
    }

    public warn(message: string): void {
        LegacyLogger.warn(message);
    }

    public error(message: string, detail?: unknown): void {
        LegacyLogger.error(`${message}${formatDetail(detail)}`);
    }
}
