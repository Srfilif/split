/**
 * Número de caso: correlativo por servidor, siempre >= 1.
 */
import { ValueObject } from '../../../shared/domain/value-object.js';
import { InvariantViolationError } from '../../../shared/domain/errors.js';

export class CaseNumber extends ValueObject<number> {
    private constructor(value: number) {
        super(value);
    }

    public static create(value: number): CaseNumber {
        if (!Number.isInteger(value) || value < 1) {
            throw new InvariantViolationError(`Número de caso inválido: ${value}`);
        }
        return new CaseNumber(value);
    }

    public next(): CaseNumber {
        return new CaseNumber(this.value + 1);
    }
}
