import type { PrismaClient } from '@prisma/client';
import type { CustomCommandData, CustomCommandRepository } from '../../domain/ports.js';

export class PrismaCustomCommandRepository implements CustomCommandRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public create(data: Omit<CustomCommandData, 'id'>): Promise<CustomCommandData> {
        return this.prisma.customCommand.create({ data });
    }

    public find(guildId: string, name: string): Promise<CustomCommandData | null> {
        return this.prisma.customCommand.findUnique({ where: { guildId_name: { guildId, name } } });
    }

    public list(guildId: string): Promise<CustomCommandData[]> {
        return this.prisma.customCommand.findMany({ where: { guildId }, orderBy: { name: 'asc' } });
    }

    public count(guildId: string): Promise<number> {
        return this.prisma.customCommand.count({ where: { guildId } });
    }

    public async delete(guildId: string, name: string): Promise<boolean> {
        const { count } = await this.prisma.customCommand.deleteMany({ where: { guildId, name } });
        return count > 0;
    }
}
