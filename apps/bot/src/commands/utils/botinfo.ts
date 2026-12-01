import { version as discordJsVersionString } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import os from 'os';
import EmbedUtils from '../../utils/embeds.js';
import ms from 'ms'; // npm install ms

export default {
    data: new SlashCommandBuilder().setName('botinfo').setDescription('Muestra información detallada del bot.'),

    category: 'Info',
    cooldown: 5,

    async execute(interaction) {
        const { client } = interaction;

        // Tiempo en línea
        const uptime = ms(client.uptime, { long: true });

        // Estadísticas
        const totalGuilds = client.guilds.cache.size;
        const totalUsers = client.users.cache.size;
        const totalChannels = client.channels.cache.size;

        // Información técnica
        const nodeVersion = process.version;
        const discordJsVersion = discordJsVersionString;
        const platform = os.platform();
        const cpu = os.cpus()[0].model;
        const memoryUsage = (process.memoryUsage().rss / 1024 / 1024).toFixed(2);

        const embed = EmbedUtils.createInfoEmbed(
            `🤖 Información del bot`,
            `Aquí tienes los detalles técnicos y generales de ${client.user.username}`,
        )
            .setThumbnail(client.user.displayAvatarURL({ dynamic: true }))
            .addFields(
                { name: '🆔 ID', value: client.user.id, inline: true },
                { name: '👨‍💻 Desarrollador', value: 'SrFilif', inline: true },
                { name: '📡 Latencia', value: `${client.ws.ping}ms`, inline: true },
                { name: '⏳ Uptime', value: uptime, inline: true },
                { name: '🌍 Servidores', value: `${totalGuilds}`, inline: true },
                { name: '👥 Usuarios', value: `${totalUsers}`, inline: true },
                { name: '📺 Canales', value: `${totalChannels}`, inline: true },
                { name: '⚙️ Node.js', value: nodeVersion, inline: true },
                { name: '📦 Discord.js', value: `v${discordJsVersion}`, inline: true },
                { name: '💻 Plataforma', value: platform, inline: true },
                { name: '🧠 Memoria usada', value: `${memoryUsage} MB`, inline: true },
                { name: '🔧 CPU', value: cpu, inline: false },
            )
            .setFooter({
                text: `Solicitado por ${interaction.user.username}`,
                iconURL: interaction.user.displayAvatarURL({ dynamic: true }),
            })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};
