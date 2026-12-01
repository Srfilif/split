import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import inviteService from '../../services/inviteService.js';

export default {
    data: new SlashCommandBuilder()
        .setName('invites')
        .setDescription('Invitaciones del servidor.')
        .setDMPermission(false)
        .addSubcommand((sub) =>
            sub
                .setName('ver')
                .setDescription('Cuántos miembros ha invitado alguien.')
                .addUserOption((option) => option.setName('usuario').setDescription('Por defecto, tú.')),
        )
        .addSubcommand((sub) => sub.setName('top').setDescription('Ranking de quienes más invitan.')),

    category: 'Info',
    cooldown: 5,

    async execute(interaction) {
        await interaction.deferReply();

        if (interaction.options.getSubcommand() === 'top') {
            const rows = await inviteService.top(interaction.guildId, 10);
            if (rows.length === 0) {
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createInfoEmbed(
                            'Ranking de invitaciones',
                            'Todavía no hay invitaciones registradas.',
                        ),
                    ],
                });
            }
            const lines = rows.map((row, index) => `**${index + 1}.** <@${row.inviterId}> — ${row.active}`);
            return interaction.editReply({
                embeds: [EmbedUtils.createInfoEmbed('Ranking de invitaciones', lines.join('\n'))],
            });
        }

        const user = interaction.options.getUser('usuario') ?? interaction.user;
        const stats = await inviteService.statsFor(interaction.guildId, user.id);
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    `Invitaciones de ${user.username}`,
                    `✅ **${stats.active}** siguen en el servidor\n🚪 **${stats.left}** se fueron\n📈 **${stats.total}** en total`,
                ),
            ],
        });
    },
};
