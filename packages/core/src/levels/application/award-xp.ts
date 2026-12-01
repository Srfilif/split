/**
 * Otorga XP por mensaje: gates (settings, bots, exclusiones, cooldown),
 * suma, detección de subida y decisiones de recompensa/anuncio.
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { IClock } from '../../shared/application/ports.js';
import { asGuildId, asUserId } from '../../shared/domain/types.js';
import type { LevelsSettingsStore } from '../../settings/levels.store.js';
import type { UserLevelsRepository, XpCooldownStore } from '../domain/ports.js';
import { levelFromTotalXp } from '../domain/xp-curve.js';

export interface AwardXpInput {
    guildId: string;
    userId: string;
    channelId: string;
    /** null cuando el mensaje no tiene miembro (por seguridad). */
    memberRoleIds: string[] | null;
    isBot: boolean;
}

export type AwardXpResult =
    | { awarded: false; leveledUp: false }
    | { awarded: true; leveledUp: false; level: number }
    | { awarded: true; leveledUp: true; newLevel: number; grantRoleIds: string[]; announceChannelId: string };

const NOT_AWARDED: AwardXpResult = { awarded: false, leveledUp: false };

export class AwardXpUseCase implements UseCase<AwardXpInput, AwardXpResult> {
    private readonly settings: LevelsSettingsStore;
    private readonly users: UserLevelsRepository;
    private readonly cooldowns: XpCooldownStore;
    private readonly clock: IClock;

    public constructor(
        settings: LevelsSettingsStore,
        users: UserLevelsRepository,
        cooldowns: XpCooldownStore,
        clock: IClock,
    ) {
        this.settings = settings;
        this.users = users;
        this.cooldowns = cooldowns;
        this.clock = clock;
    }

    public async execute(input: AwardXpInput): Promise<AwardXpResult> {
        const settings = await this.settings.getSettings(input.guildId);
        if (!settings.enabled) return NOT_AWARDED;
        if (input.isBot) return NOT_AWARDED;
        if (settings.noXpChannels.includes(input.channelId)) return NOT_AWARDED;
        if (settings.noXpRoles.length > 0 && input.memberRoleIds !== null) {
            if (input.memberRoleIds.some((roleId) => settings.noXpRoles.includes(roleId))) return NOT_AWARDED;
        }

        const now = this.clock.now().getTime();
        const key = `${input.guildId}:${input.userId}`;
        if (!this.cooldowns.checkAndMark(key, settings.cooldownSeconds * 1000, now)) return NOT_AWARDED;

        const guildId = asGuildId(input.guildId);
        const userId = asUserId(input.userId);
        const record = await this.users.getOrCreate(guildId, userId);
        const newXp = record.xp + settings.xpPerMessage;
        const updated = await this.users.addXp(guildId, userId, settings.xpPerMessage, levelFromTotalXp(newXp));
        const currentLevel = levelFromTotalXp(record.xp);
        const newLevel = levelFromTotalXp(newXp);
        if (newLevel <= currentLevel) {
            return { awarded: true, leveledUp: false, level: updated.level };
        }
        const rewards = await this.settings.listRewards(input.guildId);
        // Acumulativo (como MEE6): todos los roles ganados hasta el nivel actual.
        const grantRoleIds = rewards.filter((entry) => entry.level <= newLevel).map((entry) => entry.roleId);
        return {
            awarded: true,
            leveledUp: true,
            newLevel,
            grantRoleIds,
            announceChannelId: settings.announceChannelId || input.channelId,
        };
    }
}
