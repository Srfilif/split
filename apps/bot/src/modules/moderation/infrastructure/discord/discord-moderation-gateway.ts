/**
 * Gateway de moderación sobre discord.js: desbaneos y avisos por DM.
 * Los fallos esperados (ban inexistente, DMs cerrados) se devuelven
 * como valores, no como excepciones.
 */
import type { Client } from 'discord.js';
import type { ILogger } from '../../../../shared/application/ports.js';
import type { GuildId, UserId } from '../../../../shared/domain/types.js';
import type { ModerationGateway, UnbanResult } from '../../domain/ports.js';
import EmbedUtils from '../../../../utils/embeds.js';

const UNKNOWN_BAN_CODE = 10026;

function discordErrorCode(error: unknown): number | null {
    if (typeof error === 'object' && error !== null && 'code' in error) {
        const code = (error as { code: unknown }).code;
        return typeof code === 'number' ? code : null;
    }
    return null;
}

export class DiscordModerationGateway implements ModerationGateway {
    private readonly client: Client;
    private readonly logger: ILogger;

    public constructor(client: Client, logger: ILogger) {
        this.client = client;
        this.logger = logger;
    }

    public async unban(guildId: GuildId, userId: UserId, reason: string): Promise<UnbanResult> {
        const guild = this.client.guilds.cache.get(guildId);
        if (!guild) {
            this.logger.warn(`[moderation] Guild ${guildId} no disponible; se reintenta en la próxima pasada`);
            return 'guild-unavailable';
        }
        try {
            await guild.bans.remove(userId, reason);
            return 'unbanned';
        } catch (error) {
            if (discordErrorCode(error) === UNKNOWN_BAN_CODE) {
                this.logger.info(`[moderation] Usuario ${userId} ya no estaba baneado en ${guildId}`);
                return 'already-unbanned';
            }
            throw error;
        }
    }

    public async notifyTempBanExpired(guildId: GuildId, userId: UserId): Promise<'sent' | 'failed'> {
        try {
            const guildName = this.client.guilds.cache.get(guildId)?.name ?? 'el servidor';
            const user = await this.client.users.fetch(userId);
            await user.send({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        `Fuiste desbaneado de ${guildName}`,
                        'Tu baneo temporal ha expirado. ¡Puedes volver a entrar al servidor!',
                    ),
                ],
            });
            this.logger.info(`[moderation] ${user.tag} desbaneado automáticamente de ${guildName}`);
            return 'sent';
        } catch {
            return 'failed';
        }
    }
}
