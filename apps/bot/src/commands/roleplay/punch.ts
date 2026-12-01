import { SlashCommandBuilder } from 'discord.js';
import axios from 'axios';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('punch')
        .setDescription('Lanza un puñetazo a alguien con un GIF.')
        .addUserOption((option) => option.setName('usuario').setDescription('El usuario objetivo.').setRequired(false)),

    category: 'Acciones',
    cooldown: 5,
    permissions: [] as bigint[],

    async execute(interaction) {
        try {
            const response = await axios.get('https://nekos.best/api/v2/punch');
            const { url, anime_name, artist_href } = response.data.results[0];
            const sender = `<@${interaction.user.id}>`;
            const target = interaction.options.getUser('usuario');
            let description;
            if (target && target.id !== interaction.user.id) {
                description = `👊 ${sender} lanza un puñetazo a <@${target.id}>`;
            } else if (target) {
                description = `👊 ${sender} se pega a sí mismo... ok`;
            } else {
                description = `👊 ${sender} practica boxeo con el aire`;
            }

            const embed = EmbedUtils.createInfoEmbed('👊 ¡PUÑETAZO!', description)
                .setImage(url)
                .setFooter({
                    text: `Anime: ${anime_name ?? 'Desconocido'}`,
                    iconURL: interaction.user.displayAvatarURL(),
                });
            if (artist_href) embed.setURL(artist_href);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            Logger.error(`[roleplay/punch] ${error.message ?? error}`);
            await interaction.reply({ content: '❌ Ocurrió un error al obtener el GIF.', flags: 64 });
        }
    },
};
