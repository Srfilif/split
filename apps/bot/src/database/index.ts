import type { PrismaClient } from '@prisma/client';
import Logger from '../utils/logger.js';
import prismaSingleton from './prisma.js';

class Database {
    prisma!: PrismaClient;
    connected!: boolean;

    constructor() {
        this.prisma = prismaSingleton.getClient();
        this.connected = false;
    }

    async connect() {
        try {
            if (this.connected) return;

            await this.prisma.$connect();

            this.connected = true;
            Logger.success('🟢 Prisma conectado correctamente');
        } catch (error) {
            Logger.error('🔴 Error conectando Prisma');
            Logger.error(error);
            throw error;
        }
    }

    getPrisma() {
        if (!this.connected) {
            throw new Error('Prisma no conectado. Llama connect() primero.');
        }

        return this.prisma;
    }

    async disconnect() {
        if (this.connected) {
            await this.prisma.$disconnect();
            this.connected = false;
            Logger.info('🔵 Prisma desconectado');
        }
    }
}

export default new Database();
