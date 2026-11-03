/**
 * Puertos transversales: lo que el dominio/aplicación necesitan
 * del mundo exterior sin acoplarse a implementaciones.
 */
export interface ILogger {
    debug(message: string): void;
    info(message: string): void;
    warn(message: string): void;
    error(message: string, detail?: unknown): void;
}

export interface IClock {
    now(): Date;
}
