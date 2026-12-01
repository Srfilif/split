import { SlashCommandBuilder } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('roles')
        .setDescription('Lista todos los roles del servidor.'),

    category: 'Info',
    cooldown: 5,
    permissions: [] as any[],

    async execute(interaction) {
        const { guild } = interaction;
        const roles = guild.roles.cache.filter(role => role.id !== guild.id).sort((a, b) => b.position - a.position);

        const rolesList = roles.map(role => role.toString()).join(', ') || 'No hay roles en este servidor.';

        const embed = EmbedUtils.createInfoEmbed(
            `Roles en ${guild.name}`,
            rolesList
        );
        
        await interaction.reply({ embeds: [embed] });
    }
};