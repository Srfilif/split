import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { errorResponse } from '@split/contracts';
import type { ErrorCode } from '@split/contracts';
import { ApiException } from './api-exceptions.js';

function statusToCode(status: number): ErrorCode {
    if (status === HttpStatus.BAD_REQUEST) return 'VALIDATION_ERROR';
    if (status === HttpStatus.UNAUTHORIZED) return 'UNAUTHORIZED';
    if (status === HttpStatus.FORBIDDEN) return 'FORBIDDEN';
    if (status === HttpStatus.NOT_FOUND) return 'NOT_FOUND';
    if (status === HttpStatus.TOO_MANY_REQUESTS) return 'RATE_LIMITED';
    return 'INTERNAL';
}

function httpMessage(exception: HttpException): string {
    const body = exception.getResponse();
    if (typeof body === 'string') return body;
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.map(String).join('; ');
    return 'Error interno del servidor';
}

/** Toda respuesta de error sale como sobre { error, code, details?, botIn? }. */
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
    private readonly logger = new Logger(ApiErrorFilter.name);

    public catch(exception: unknown, host: ArgumentsHost): void {
        const ctx = host.switchToHttp();
        const res = ctx.getResponse<Response>();
        const req = ctx.getRequest<Request>();

        if (exception instanceof ApiException) {
            res.status(exception.getStatus()).json(exception.getResponse());
            return;
        }
        if (exception instanceof HttpException) {
            const status = exception.getStatus();
            if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
                this.logger.error(`${req.method} ${req.path}: ${httpMessage(exception)}`);
            }
            res.status(status).json(errorResponse(statusToCode(status), httpMessage(exception)));
            return;
        }
        this.logger.error(
            `${req.method} ${req.path}: ${exception instanceof Error ? (exception.stack ?? exception.message) : String(exception)}`,
        );
        res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(errorResponse('INTERNAL', 'Error interno del servidor'));
    }
}
