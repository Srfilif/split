import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import levelService from '../../services/levelService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('givexp')
        .setDescription('⚡ Otorga (o quita) XP a un usuario')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addUserOption((opt) => opt.setName('usuario').setDescription('Usuario destinatario').setRequired(true))
        .addIntegerOption((opt) =>
            opt
                .setName('cantidad')
                .setDescription('Cantidad de XP (negativa para quitar)')
                .setRequired(true)
                .setMinValue(-1000000)
                .setMaxValue(1000000),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const target = interaction.options.getUser('usuario');
            const amount = interaction.options.getInteger('cantidad');

            if (amount === 0)
                return interaction.editReply({
                    embeds: [EmbedUtils.createErrorEmbed('Cantidad inválida', 'La cantidad no puede ser 0.')],
                });
            if (target.bot)
                return interaction.editReply({
                    embeds: [EmbedUtils.createErrorEmbed('Acción inválida', 'Los bots no reciben XP.')],
                });

            const result = await levelService.addXp(interaction.guildId, target.id, amount);
            const member = await interaction.guild.members.fetch(target.id).catch(() => null);
            if (member) await levelService.syncMemberRoles(member, result.level);

            const description =
                amount > 0
                    ? `⚡ Se otorgaron **${amount.toLocaleString()} XP** a ${target}.`
                    : `🔻 Se quitaron **${Math.abs(amount).toLocaleString()} XP** a ${target}.`;

            await interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed('XP actualizada', description).addFields(
                        { name: '⭐ XP total', value: `${result.xp.toLocaleString()}`, inline: true },
                        { name: '🏆 Nivel', value: `${result.level}`, inline: true },
                        ...(result.leveledUp
                            ? [{ name: '🎉', value: '¡El usuario subió de nivel con este cambio!' }]
                            : []),
                    ),
                ],
            });

            Logger.command(interaction.user.tag, 'givexp', interaction.guild.name);
        } catch (err) {
            Logger.error(`[givexp] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar la XP.')],
            });
        }
    },
};
