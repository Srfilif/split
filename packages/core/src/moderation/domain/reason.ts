/**
 * Razón de una sanción. Nunca vacía (usa el valor por defecto)
 * y acotada para caber en los embeds.
 */
import { ValueObject } from '../../../shared/domain/value-object.js';

export class Reason extends ValueObject<string> {
    public static readonly MAX_LENGTH = 1000;
    public static readonly DEFAULT = 'Sin razón especificada';

    private constructor(value: string) {
        super(value);
    }

    public static create(value: string | null | undefined): Reason {
        const trimmed = (value ?? '').trim();
        if (trimmed === '') return new Reason(Reason.DEFAULT);
        return new Reason(trimmed.slice(0, Reason.MAX_LENGTH));
    }
}
