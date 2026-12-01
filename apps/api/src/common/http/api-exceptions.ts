import { HttpException } from '@nestjs/common';
import { ERROR_STATUS } from '@split/contracts';
import type { ErrorCode } from '@split/contracts';

/** Excepción con código estable de @split/contracts. */
export class ApiException extends HttpException {
    public readonly code: ErrorCode;

    public constructor(code: ErrorCode, message: string, extra?: { details?: unknown; botIn?: boolean }) {
        super({ error: message, code, ...extra }, ERROR_STATUS[code]);
        this.code = code;
    }
}

export class ValidationException extends ApiException {
    public constructor(details: unknown, message = 'Petición inválida') {
        super('VALIDATION_ERROR', message, { details });
    }
}

export class UnauthorizedApiException extends ApiException {
    public constructor(message = 'No has iniciado sesión') {
        super('UNAUTHORIZED', message);
    }
}

export class ForbiddenApiException extends ApiException {
    public constructor(message = 'Necesitas el permiso Gestionar servidor') {
        super('FORBIDDEN', message);
    }
}

export class GuildNotFoundException extends ApiException {
    public constructor(message = 'Servidor no encontrado') {
        super('NOT_FOUND', message);
    }
}

export class ModuleNotFoundException extends ApiException {
    public constructor(message = 'Módulo desconocido') {
        super('NOT_FOUND', message);
    }
}

export class BotMissingException extends ApiException {
    public constructor(message = 'El bot no está en este servidor') {
        super('BOT_MISSING', message, { botIn: false });
    }
}

export class RateLimitedException extends ApiException {
    public constructor(message = 'Demasiadas peticiones, espera un momento') {
        super('RATE_LIMITED', message);
    }
}
