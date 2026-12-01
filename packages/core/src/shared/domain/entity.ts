/**
 * Base de entidades: identidad estable + igualdad por id.
 * Las props viven protegidas; cada entidad expone getters tipados.
 */
export abstract class Entity<TId, TProps> {
    public readonly id: TId;
    protected readonly props: TProps;

    protected constructor(id: TId, props: TProps) {
        this.id = id;
        this.props = props;
    }

    public equals(other: unknown): boolean {
        return other instanceof Entity && other.id === (this.id as unknown);
    }
}
