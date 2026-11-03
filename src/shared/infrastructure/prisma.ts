/**
 * Acceso tipado al singleton de Prisma existente.
 * Los repositorios reciben el cliente por inyección (testeables),
 * y la raíz de composición lo obtiene de aquí.
 */
import type { PrismaClient } from '@prisma/client';
import database from '../../database/index.js';

interface DatabaseSingleton {
    getPrisma(): PrismaClient;
}

export function getPrismaClient(): PrismaClient {
    return (database as unknown as DatabaseSingleton).getPrisma();
}
