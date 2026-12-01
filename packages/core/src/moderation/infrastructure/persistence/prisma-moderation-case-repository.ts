/**
 * Adaptador Prisma del repositorio de casos. La numeración correlativa
 * se calcula DENTRO de la transacción con reintento ante colisiones.
 */
import type { PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';
import type { ILogger } from '../../../../shared/application/ports.js';
import type { GuildId, UserId } from '../../../../shared/domain/types.js';
import type { ModerationCase, NewModerationCaseProps } from '../../domain/moderation-case.js';
import type { ModerationAction } from '../../domain/case-kinds.js';
import type { CaseWithWarning, ModerationCaseRepository } from '../../domain/ports.js';
import { toModerationCase, toWarning } from './mappers.js';

const MAX_NUMBERING_ATTEMPTS = 3;

function isUniqueViolation(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export class PrismaModerationCaseRepository implements ModerationCaseRepository {
    private readonly prisma: PrismaClient;
    private readonly logger: ILogger;

    public constructor(prisma: PrismaClient, logger: ILogger) {
        this.prisma = prisma;
        this.logger = logger;
    }

    public async create(input: NewModerationCaseProps): Promise<ModerationCase> {
        let lastError: unknown = null;
        for (let attempt = 1; attempt <= MAX_NUMBERING_ATTEMPTS; attempt += 1) {
            try {
                const row = await this.prisma.$transaction(async (tx) => {
                    const last = await tx.moderationCase.findFirst({
                        where: { guildId: input.guildId },
                        orderBy: { caseNumber: 'desc' },
                        select: { caseNumber: true },
                    });
                    const caseNumber = (last?.caseNumber ?? 0) + 1;
                    return tx.moderationCase.create({
                        data: {
                            caseNumber,
                            guildId: input.guildId,
                            userId: input.userId,
                            executorId: input.executorId,
                            action: input.action,
                            source: input.source,
                            reason: input.reason.value,
                            channelId: input.channelId,
                            metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
                        },
                    });
                });
                return toModerationCase(row);
            } catch (error) {
                if (!isUniqueViolation(error) || attempt === MAX_NUMBERING_ATTEMPTS) throw error;
                lastError = error;
                this.logger.warn(
                    `[moderation] Colisión de caseNumber (intento ${attempt}/${MAX_NUMBERING_ATTEMPTS}), reintentando...`,
                );
            }
        }
        throw lastError;
    }

    public async findByNumber(guildId: GuildId, caseNumber: number): Promise<CaseWithWarning | null> {
        const row = await this.prisma.moderationCase.findUnique({
            where: { guildId_caseNumber: { guildId, caseNumber } },
            include: { warning: true },
        });
        if (!row) return null;
        return { case: toModerationCase(row), warning: row.warning ? toWarning(row.warning) : null };
    }

    public async findUserHistory(
        guildId: GuildId,
        userId: UserId,
        limit: number,
        offset: number,
    ): Promise<{ cases: CaseWithWarning[]; total: number }> {
        const [rows, total] = await Promise.all([
            this.prisma.moderationCase.findMany({
                where: { guildId, userId },
                orderBy: { createdAt: 'desc' },
                take: limit,
                skip: offset,
                include: { warning: true },
            }),
            this.prisma.moderationCase.count({ where: { guildId, userId } }),
        ]);
        return {
            cases: rows.map((row) => ({
                case: toModerationCase(row),
                warning: row.warning ? toWarning(row.warning) : null,
            })),
            total,
        };
    }

    public async countByModerator(
        guildId: GuildId,
        executorId: UserId,
    ): Promise<{ byAction: Array<{ action: ModerationAction; count: number }>; total: number }> {
        const [grouped, total] = await Promise.all([
            this.prisma.moderationCase.groupBy({
                by: ['action'],
                where: { guildId, executorId },
                _count: { action: true },
            }),
            this.prisma.moderationCase.count({ where: { guildId, executorId } }),
        ]);
        return {
            byAction: grouped.map((row) => ({ action: row.action as ModerationAction, count: row._count.action })),
            total,
        };
    }
}
