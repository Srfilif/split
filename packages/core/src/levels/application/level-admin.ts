/**
 * Administración de niveles + lecturas (rank, leaderboard).
 */
import type { UseCase } from '../../shared/application/use-case.js';
import { asGuildId, asUserId } from '../../shared/domain/types.js';
import { levelFromTotalXp } from '../domain/xp-curve.js';
import { computeRankProgress } from '../domain/rank-progress.js';
import type { UserLevelData, UserLevelsRepository } from '../domain/ports.js';

export class GrantXpUseCase implements UseCase<
    { guildId: string; userId: string; amount: number },
    { xp: number; level: number; leveledUp: boolean }
> {
    private readonly users: UserLevelsRepository;

    public constructor(users: UserLevelsRepository) {
        this.users = users;
    }

    public async execute(input: {
        guildId: string;
        userId: string;
        amount: number;
    }): Promise<{ xp: number; level: number; leveledUp: boolean }> {
        const record = await this.users.getOrCreate(asGuildId(input.guildId), asUserId(input.userId));
        const newXp = Math.max(0, record.xp + input.amount);
        const newLevel = levelFromTotalXp(newXp);
        await this.users.setXp(asGuildId(input.guildId), asUserId(input.userId), newXp, newLevel);
        return { xp: newXp, level: newLevel, leveledUp: newLevel > record.level };
    }
}

export class ResetProgressUseCase implements UseCase<{ guildId: string; userId: string }, void> {
    private readonly users: UserLevelsRepository;

    public constructor(users: UserLevelsRepository) {
        this.users = users;
    }

    public async execute(input: { guildId: string; userId: string }): Promise<void> {
        await this.users.deleteUser(asGuildId(input.guildId), asUserId(input.userId));
    }
}

export interface RankData {
    xp: number;
    level: number;
    rank: number;
    messageCount: number;
    xpForNext: number;
    progress: number;
    messagesToNext: number;
}

export interface XpLeaderboardData {
    entries: UserLevelData[];
    total: number;
    page: number;
    totalPages: number;
}

export class LevelFinder {
    private readonly users: UserLevelsRepository;

    public constructor(users: UserLevelsRepository) {
        this.users = users;
    }

    public async getRankData(guildId: string, userId: string): Promise<RankData> {
        const record = await this.users.getOrCreate(asGuildId(guildId), asUserId(userId));
        const rank = await this.users.getRank(asGuildId(guildId), record.xp);
        const progress = computeRankProgress(record.xp, record.level);
        return {
            xp: record.xp,
            level: record.level,
            rank,
            messageCount: record.messageCount,
            xpForNext: progress.xpForNext,
            progress: progress.progress,
            messagesToNext: progress.messagesToNext,
        };
    }

    public async getLeaderboard(guildId: string, page = 1, pageSize = 10): Promise<XpLeaderboardData> {
        const skip = (page - 1) * pageSize;
        const { entries, total } = await this.users.leaderboard(asGuildId(guildId), pageSize, skip);
        return { entries, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
    }
}
