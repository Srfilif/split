/**
 * Errores de economía con `code` estable (los mensajes legacy se conservan
 * porque la presentación los compara).
 */
export class InsufficientFundsError extends Error {
    public readonly code = 'FONDOS_INSUFICIENTES';

    public constructor() {
        super('FONDOS_INSUFICIENTES');
        this.name = 'InsufficientFundsError';
    }
}

export type ShopErrorCode = 'ITEM_NO_ENCONTRADO' | 'ITEM_NO_DISPONIBLE' | 'SIN_STOCK';

export class ShopError extends Error {
    public readonly code: ShopErrorCode;

    public constructor(code: ShopErrorCode) {
        super(code);
        this.name = 'ShopError';
        this.code = code;
    }
}
