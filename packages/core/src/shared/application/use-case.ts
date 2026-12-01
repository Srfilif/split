/**
 * Contrato de caso de uso: una intención del usuario, un método.
 * Las lecturas (queries) usan Finders en vez de casos de uso.
 */
export interface UseCase<TInput, TOutput> {
    execute(input: TInput): Promise<TOutput>;
}
