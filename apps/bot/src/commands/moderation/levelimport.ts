import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType,
    MessageFlags,
    PermissionFlagsBits,
    SlashCommandBuilder,
} from 'discord.js';
import levelService from '../../services/levelService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';
import { fetchMee6Leaderboard, Mee6ImportError } from '../../utils/mee6Import.js';

export default {
    data: new SlashCommandBuilder()
        .setName('levelimport')
        .setDescription('📥 Importa los niveles desde MEE6 (reemplaza los niveles actuales)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setDMPermission(false),

    category: 'Moderación',
    cooldown: 30,

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let players;
        try {
            players = await fetchMee6Leaderboard(interaction.guildId);
        } catch (error) {
            const message = error instanceof Mee6ImportError ? error.message : 'No se pudo contactar con MEE6.';
            Logger.warn(`[levelimport] ${error.message}`);
            return interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('No se pudo importar', message)] });
        }
        if (players.length === 0) {
            return interaction.editReply({
                embeds: [EmbedUtils.createWarningEmbed('Sin datos', 'MEE6 no devolvió ningún miembro con XP.')],
            });
        }

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId('levelimport:confirm')
                .setLabel('Reemplazar y importar')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('levelimport:cancel').setLabel('Cancelar').setStyle(ButtonStyle.Secondary),
        );
        const reply = await interaction.editReply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'Confirmar importación',
                    `Se encontraron **${players.length.toLocaleString('es-ES')}** miembros en MEE6.\n` +
                        '**Esto borra todos los niveles actuales de este servidor** y los reemplaza. No se puede deshacer.',
                ),
            ],
            components: [row],
        });

        let choice;
        try {
            choice = await reply.awaitMessageComponent({
                componentType: ComponentType.Button,
                filter: (i) => i.user.id === interaction.user.id,
                time: 60_000,
            });
        } catch {
            return interaction.editReply({ content: 'Importación cancelada por tiempo.', embeds: [], components: [] });
        }
        if (choice.customId !== 'levelimport:confirm') {
            return choice.update({ content: 'Importación cancelada.', embeds: [], components: [] });
        }

        await choice.update({ content: 'Importando…', embeds: [], components: [] });
        try {
            const imported = await levelService.importAll(interaction.guildId, players);
            Logger.info(
                `[levelimport] ${interaction.user.tag} importó ${imported} niveles en ${interaction.guild.name}`,
            );
            return interaction.editReply({
                content: '',
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        'Importación completada',
                        `Se importaron **${imported.toLocaleString('es-ES')}** miembros. Los roles de recompensa se aplican cuando suban de nivel o con \`/givexp\`.`,
                    ),
                ],
            });
        } catch (error) {
            Logger.error(`[levelimport] ${error.message}`);
            return interaction.editReply({
                content: '',
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudieron guardar los niveles.')],
            });
        }
    },
};
