import { PrismaClient } from '@prisma/client';

/**
 * Singleton del cliente Prisma.
 * El módulo cacheado de Node ya garantiza una única instancia por proceso;
 * la clase protege además contra instanciaciones manuales adicionales.
 */
class PrismaSingleton {
    static instance: PrismaSingleton;
    client!: PrismaClient;

    constructor() {
        if (!PrismaSingleton.instance) {
            this.client = new PrismaClient({
                log: ['error', 'warn'],
            });

            PrismaSingleton.instance = this;
        }
        // Sin `return` en el constructor: los consumidores SIEMPRE deben usar
        // getClient(), que devuelve el cliente canónico aunque alguien haga `new`.
    }

    getClient() {
        return PrismaSingleton.instance.client;
    }
}

export default new PrismaSingleton();
