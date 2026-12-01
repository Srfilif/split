'use strict';

/**
 * Cierre ordenado: ejecuta los pasos en serie, registra fallos sin abortar,
 * cierra el logger y sale con 0. Una segunda señal fuerza la salida con 1.
 * Los pasos son inyectables para probarlo sin Discord ni BD.
 */
interface ShutdownStep {
    name: string;
    run: () => unknown;
}
interface ShutdownOptions {
    steps?: ShutdownStep[];
    logger?: { info: (m: string) => void; error: (m: string) => void };
    exit?: (code: number) => void;
    closeLogger?: (() => unknown) | null;
}

function createShutdownHandler({
    steps = [],
    logger = console,
    exit = (code: number) => process.exit(code),
    closeLogger = null,
}: ShutdownOptions = {}) {
    let shuttingDown = false;

    return async function shutdown(signal = 'SIGTERM') {
        if (shuttingDown) {
            logger.error(`Segunda señal (${signal}): salida forzosa`);
            exit(1);
            return;
        }
        shuttingDown = true;
        logger.info(`Recibida señal de cierre (${signal}). Cerrando bot de manera elegante...`);
        for (const step of steps) {
            try {
                await step.run();
            } catch (error) {
                logger.error(`Error cerrando ${step.name}: ${error.message}`);
            }
        }
        if (closeLogger) {
            try {
                await closeLogger();
            } catch (error) {
                logger.error(`Error cerrando logger: ${error.message}`);
            }
        }
        exit(0);
    };
}

export default { createShutdownHandler };
