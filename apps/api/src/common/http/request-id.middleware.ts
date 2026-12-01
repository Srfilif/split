import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export interface RequestWithId extends Request {
    requestId?: string;
}

/** Propaga X-Request-Id entrante o genera uno; lo expone en req y en la respuesta. */
export function requestId(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header('x-request-id');
    const id = incoming && incoming.trim() !== '' ? incoming.trim().slice(0, 128) : randomUUID();
    (req as RequestWithId).requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
}
