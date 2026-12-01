const { SlashCommandBuilder } = require('discord.js');
const levelService = require('../../services/levelService');
const EmbedUtils = require('../../utils/embeds');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rank')
        .setDescription('📊 Muestra tu nivel y XP en este servidor')
        .addUserOption(opt =>
            opt.setName('usuario')
                .setDescription('Usuario cuyo nivel quieres consultar')
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const target = interaction.options.getUser('usuario') ?? interaction.user;
            const data = await levelService.getRankData(interaction.guildId, target.id);

            const totalForCurrent = levelService.totalXpForLevel(data.level);
            const xpInLevel = data.xp - totalForCurrent;
            const xpNeeded  = data.xpForNext - totalForCurrent;

            const embed = EmbedUtils.createInfoEmbed(
                `📊 Nivel de ${target.username}`,
                `${target} va por el **nivel ${data.level}** en ${interaction.guild.name}`
            )
                .setThumbnail(target.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: '🏆 Nivel',     value: `**${data.level}**`,                      inline: true },
                    { name: '⭐ XP total',  value: `**${data.xp.toLocaleString()}**`,        inline: true },
                    { name: '#️⃣ Posición', value: `**#${data.rank}**`,                      inline: true },
                    { name: '💬 Mensajes',  value: `${data.messageCount.toLocaleString()}`,  inline: true },
                    {
                        name: `📈 Progreso al nivel ${  data.level + 1}`,
                        value: `\`${_progressBar(data.progress)}\` **${data.progress}%**\n**${xpInLevel.toLocaleString()} / ${xpNeeded.toLocaleString()}** XP`,
                        inline: false,
                    },
                );

            await interaction.editReply({ embeds: [embed] });
            Logger.command(interaction.user.tag, 'rank', interaction.guild.name);
        } catch (err) {
            Logger.error(`[rank] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo obtener el rango.')],
            });
        }
    },
};

function _progressBar(progress, size = 12) {
    const filled = Math.round((progress / 100) * size);
    return '█'.repeat(filled) + '░'.repeat(Math.max(0, size - filled));
}
