import { SlashCommandBuilder } from 'discord.js';
import axios from 'axios';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('shoot')
        .setDescription('Dispara a alguien con un GIF (pistola de agua).')
        .addUserOption((option) => option.setName('usuario').setDescription('El usuario objetivo.').setRequired(false)),

    category: 'Acciones',
    cooldown: 5,
    permissions: [] as bigint[],

    async execute(interaction) {
        try {
            const response = await axios.get('https://nekos.best/api/v2/shoot');
            const { url, anime_name, artist_href } = response.data.results[0];
            const sender = `<@${interaction.user.id}>`;
            const target = interaction.options.getUser('usuario');
            let description;
            if (target && target.id !== interaction.user.id) {
                description = `🔫 ${sender} dispara a <@${target.id}>`;
            } else if (target) {
                description = `🔫 ${sender} se dispara... ¡ni lo pienses!`;
            } else {
                description = `🔫 ${sender} dispara balas imaginarias`;
            }

            const embed = EmbedUtils.createInfoEmbed('🔫 ¡PUM!', description)
                .setImage(url)
                .setFooter({
                    text: `Anime: ${anime_name ?? 'Desconocido'}`,
                    iconURL: interaction.user.displayAvatarURL(),
                });
            if (artist_href) embed.setURL(artist_href);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(`[roleplay/shoot] ${error.message ?? error}`);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener el GIF.', flags: 64 });
        }
    },
};
