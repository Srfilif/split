import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import ModerationService from '../../services/ModerationService.js';
import EmbedUtils from '../../utils/embeds.js';

import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('removewarn')
        .setDescription('❌ Elimina una advertencia específica por número de caso')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addIntegerOption(opt =>
            opt.setName('caso')
                .setDescription('Número de caso del warn a eliminar')
                .setRequired(true)
                .setMinValue(1))
        .addStringOption(opt =>
            opt.setName('razon')
                .setDescription('Razón de la eliminación')
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply({ flags: 64 });

        const caseNumber = interaction.options.getInteger('caso');
        const reason     = interaction.options.getString('razon') ?? 'Sin razón especificada';

        const REASON_MAP = {
            not_found:        `No se encontró el caso **#${caseNumber}** en este servidor.`,
            not_warn:         `El caso **#${caseNumber}** no es una advertencia.`,
            no_warning:       `El caso **#${caseNumber}** no tiene un warning asociado.`,
            already_inactive: `La advertencia del caso **#${caseNumber}** ya fue eliminada anteriormente.`,
        };

        try {
            const result = await ModerationService.removeWarn(interaction.guildId, caseNumber);

            if (!result.success && 'reason' in result) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createErrorEmbed(
                            'No se pudo eliminar',
                            REASON_MAP[result.reason] ?? 'Error desconocido.'
                        ),
                    ],
                });
            }

            const { moderationCase } = result;
            const embed = EmbedUtils.createSuccessEmbed(
                'Advertencia eliminada',
                `La advertencia del caso **#${caseNumber}** ha sido desactivada.`
            ).addFields(
                { name: '👤 Usuario',      value: `<@${moderationCase.userId}>`,     inline: true },
                { name: '🔨 Moderador',    value: `${interaction.user}`,              inline: true },
                { name: '📋 Caso',         value: `#${caseNumber}`,                   inline: true },
                { name: '📝 Razón original', value: moderationCase.reason ?? 'N/A',  inline: false },
                { name: '📝 Razón remoción', value: reason,                          inline: false },
            );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'removewarn', interaction.guild.name);
        } catch (err) {
            Logger.error(`[removewarn] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo eliminar la advertencia.')],
            });
        }
    },
};