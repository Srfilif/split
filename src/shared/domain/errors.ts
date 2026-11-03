/**
 * Errores del dominio. Toda regla de negocio violada lanza un DomainError
 * con un `code` estable que la presentación puede mapear a mensajes.
 */
export class DomainError extends Error {
    public readonly code: string;

    public constructor(code: string, message: string) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
    }
}

export class EntityNotFoundError extends DomainError {
    public constructor(entity: string, criteria = '') {
        super('NOT_FOUND', `${entity} no encontrado${criteria ? `: ${criteria}` : ''}`);
    }
}

export class InvariantViolationError extends DomainError {
    public constructor(message: string) {
        super('INVARIANT_VIOLATION', message);
    }
}
