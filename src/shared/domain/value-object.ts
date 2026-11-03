/**
 * Base de value objects: igualdad por valor, inmutables.
 */
export abstract class ValueObject<T> {
    public readonly value: T;

    protected constructor(value: T) {
        this.value = value;
    }

    public equals(other: unknown): boolean {
        if (!(other instanceof ValueObject)) return false;
        if (typeof this.value !== 'object' || this.value === null) {
            return Object.is(this.value, other.value);
        }
        return JSON.stringify(this.value) === JSON.stringify(other.value);
    }

    public toString(): string {
        return String(this.value);
    }
}
