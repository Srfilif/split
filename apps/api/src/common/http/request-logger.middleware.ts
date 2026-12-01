import type { NextFunction, Request, Response } from 'express';

export type HttpLogFn = (message: string) => void;

const SKIPPED_PATHS = new Set(['/health', '/ready']);

/** Access log mínimo: método, ruta, estado y ms. Omite health checks. */
export function createRequestLogger(log: HttpLogFn) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (SKIPPED_PATHS.has(req.path)) {
            next();
            return;
        }
        const started = Date.now();
        res.on('finish', () => {
            log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`);
        });
        next();
    };
}
