const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

const ACTION_EMOJI = {
    WARN:      '⚠️',
    KICK:      '👢',
    BAN:       '🔨',
    UNBAN:     '✅',
    TIMEOUT:   '⏱️',
    UNTIMEOUT: '🔊',
    SOFTBAN:   '🌊',
    AUTOMOD:   '🤖',
};

const ACTION_COLOR = {
    WARN:      '#ffff00',
    KICK:      '#ff8800',
    BAN:       '#ff0000',
    UNBAN:     '#00ff00',
    TIMEOUT:   '#ff8800',
    UNTIMEOUT: '#00ccff',
    SOFTBAN:   '#ff4444',
    AUTOMOD:   '#aa44ff',
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('case')
        .setDescription('🔍 Muestra información detallada de un caso de moderación')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addIntegerOption(opt =>
            opt.setName('numero')
                .setDescription('Número de caso')
                .setRequired(true)
                .setMinValue(1)),

    async execute(interaction) {
        await interaction.deferReply({ flags: 64 });

        const caseNumber = interaction.options.getInteger('numero');

        try {
            const moderationCase = await ModerationService.getCaseByNumber(interaction.guildId, caseNumber);

            if (!moderationCase) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createErrorEmbed(
                            'Caso no encontrado',
                            `No existe el caso **#${caseNumber}** en este servidor.`
                        ),
                    ],
                });
            }

            const color  = ACTION_COLOR[moderationCase.action] ?? '#5865F2';
            const emoji  = ACTION_EMOJI[moderationCase.action] ?? '•';
            const target = await interaction.client.users.fetch(moderationCase.userId).catch(() => null);

            const embed = EmbedUtils.createBasicEmbed(
                `${emoji} Caso #${caseNumber} — ${moderationCase.action}`,
                `Detalle del caso de moderación`,
                color
            );

            embed.addFields(
                {
                    name: '👤 Usuario',
                    value: target
                        ? `${target.tag}\n\`${target.id}\``
                        : `\`${moderationCase.userId}\``,
                    inline: true,
                },
                {
                    name: '🔨 Moderador',
                    value: moderationCase.executorId
                        ? `<@${moderationCase.executorId}>`
                        : 'Sistema',
                    inline: true,
                },
                { name: '⚙️ Fuente',  value: moderationCase.source,                                          inline: true },
                { name: '📝 Razón',   value: moderationCase.reason ?? 'Sin razón especificada',               inline: false },
                { name: '📅 Creado',  value: `<t:${Math.floor(moderationCase.createdAt.getTime() / 1000)}:F>`, inline: true },
                { name: '🔄 Actualizado', value: `<t:${Math.floor(moderationCase.updatedAt.getTime() / 1000)}:R>`, inline: true },
            );

            if (moderationCase.channelId) {
                embed.addFields({ name: '💬 Canal', value: `<#${moderationCase.channelId}>`, inline: true });
            }

            // Warning info
            if (moderationCase.warning) {
                embed.addFields({
                    name: '⚠️ Warning',
                    value: `Estado: **${moderationCase.warning.active ? '🟢 Activo' : '🔴 Inactivo'}**`,
                    inline: true,
                });
            }

            // Metadata extra
            if (moderationCase.metadata && Object.keys(moderationCase.metadata).length) {
                const meta = Object.entries(moderationCase.metadata)
                    .map(([k, v]) => `**${k}:** ${v}`)
                    .join('\n');
                embed.addFields({ name: '📊 Metadata', value: meta, inline: false });
            }

            if (target) embed.setThumbnail(target.displayAvatarURL({ dynamic: true, size: 128 }));

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'case', interaction.guild.name);
        } catch (err) {
            Logger.error(`[case] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el caso.')],
            });
        }
    },
};