// commands/moderation/clearwarnings.js
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const ModerationService = require('../../services/ModerationService');
const EmbedUtils = require('../../utils/embeds');

const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clearwarnings')
        .setDescription('🗑️ Limpia todas las advertencias activas de un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(opt =>
            opt.setName('usuario')
                .setDescription('Usuario a limpiar')
                .setRequired(true))
        .addStringOption(opt =>
            opt.setName('razon')
                .setDescription('Razón')
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const target = interaction.options.getUser('usuario');
        const reason = interaction.options.getString('razon') ?? 'Sin razón especificada';

        try {
            const cleared = await ModerationService.clearWarnings(interaction.guildId, target.id);

            if (cleared === 0) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            'Sin advertencias activas',
                            `${target} no tiene advertencias activas que limpiar.`
                        ),
                    ],
                });
            }

            const embed = EmbedUtils.createSuccessEmbed(
                'Advertencias limpiadas',
                `Se limpiaron **${cleared}** advertencias de ${target}.`
            ).addFields(
                { name: '👤 Usuario',    value: `${target} (${target.id})`, inline: true },
                { name: '🔨 Moderador', value: `${interaction.user}`,       inline: true },
                { name: '📝 Razón',     value: reason,                      inline: false },
                { name: '🗑️ Eliminadas', value: `${cleared} advertencias`,  inline: true },
            );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'clearwarnings', interaction.guild.name);
        } catch (err) {
            Logger.error(`[clearwarnings] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudieron limpiar las advertencias.')],
            });
        }
    },
};