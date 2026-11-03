const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warnings')
        .setDescription('📋 Muestra las advertencias activas de un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('usuario')
                .setDescription('Usuario a consultar')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ flags: 64 });

        const target = interaction.options.getUser('usuario');

        try {
            const warnings = await ModerationService.getWarnings(interaction.guildId, target.id);
            const config   = await ModerationService.getConfig(interaction.guildId);

            if (!warnings.length) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createSuccessEmbed(
                            'Sin advertencias',
                            `${target} no tiene advertencias activas en este servidor.`
                        ),
                    ],
                });
            }

            const embed = EmbedUtils.createWarningEmbed(
                `Advertencias de ${target.username}`,
                `**${warnings.length}/${config.warnLimit}** advertencias activas`
            )
                .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 128 }));

            const fields = warnings.slice(0, 10).map((w, i) => ({
                name: `⚠️ Warn #${i + 1} — Caso #${w.case.caseNumber}`,
                value: [
                    `**Razón:** ${w.case.reason ?? 'Sin razón'}`,
                    `**Moderador:** <@${w.case.executorId ?? 'Sistema'}>`,
                    `**Fecha:** <t:${Math.floor(w.createdAt.getTime() / 1000)}:R>`,
                ].join('\n'),
                inline: false,
            }));

            embed.addFields(fields);

            if (warnings.length > 10) {
                embed.setFooter({ text: `Mostrando 10/${warnings.length} advertencias | ${config.embedFooter ?? ''}` });
            }

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'warnings', interaction.guild.name);
        } catch (err) {
            Logger.error(`[warnings] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudieron obtener las advertencias.')],
            });
        }
    },
};