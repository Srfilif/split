import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

import db from '../../database/index.js';

const MAX_AGE_MS = 13.5 * 24 * 60 * 60 * 1000; // Discord solo permite borrar < 14 días

export default {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('🧹 Borra mensajes masivamente en este canal')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addIntegerOption((opt) =>
            opt
                .setName('cantidad')
                .setDescription('Cantidad de mensajes a borrar (1–100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100),
        )
        .addUserOption((opt) =>
            opt.setName('usuario').setDescription('Borrar solo los mensajes de este usuario').setRequired(false),
        )
        .addBooleanOption((opt) =>
            opt
                .setName('silencioso')
                .setDescription('No mostrar mensaje de confirmación en el canal')
                .setRequired(false),
        ),

    async execute(interaction) {
        await interaction.deferReply({ flags: 64 }); // Ephemeral

        const amount = interaction.options.getInteger('cantidad');
        const targetUser = interaction.options.getUser('usuario');
        const silent = interaction.options.getBoolean('silencioso') ?? false;
        const executor = interaction.member;

        if (!interaction.channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.ManageMessages)) {
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Sin permisos',
                        'No tengo permiso de gestionar mensajes en este canal.',
                    ),
                ],
            });
        }

        try {
            let total = 0;

            if (targetUser) {
                // Filtrado por usuario: hasta 4 pasadas de 100 mensajes
                for (let i = 0; i < 4 && total < amount; i++) {
                    const fetched = await interaction.channel.messages.fetch({ limit: 100 });
                    const candidates = [...fetched.values()]
                        .filter((m) => m.author.id === targetUser.id && Date.now() - m.createdTimestamp < MAX_AGE_MS)
                        .slice(0, amount - total);

                    if (candidates.length === 0) break;

                    const batch = await interaction.channel.bulkDelete(candidates, true);
                    total += batch.size;
                }
            } else {
                // Borrado directo (bulkDelete ignora los >14 días con la opción true)
                const deleted = await interaction.channel.bulkDelete(amount, true);
                total = deleted.size;
            }

            // Registrar en la base de datos
            try {
                await db.getPrisma().purgeLog.create({
                    data: {
                        guildId: interaction.guildId,
                        channelId: interaction.channelId,
                        executorId: executor.id,
                        count: total,
                    },
                });
            } catch (dbErr) {
                Logger.warn(`[purge] No se pudo registrar en la DB: ${dbErr.message}`);
            }

            Logger.command(executor.user.tag, 'purge', interaction.guild.name);

            if (silent) {
                // La interacción ya fue diferida como efímera: hay que responderla
                // aunque no se publique confirmación en el canal.
                return interaction.editReply({
                    embeds: [
                        EmbedUtils.createSuccessEmbed(
                            'Mensajes eliminados',
                            `🧹 **${total}** mensaje(s) eliminado(s)${targetUser ? ` de **${targetUser.tag}**` : ''}.`,
                        ),
                    ],
                });
            }

            const confirmMsg = await interaction.channel.send({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        'Mensajes eliminados',
                        `🧹 **${total}** mensaje(s) eliminado(s)${targetUser ? ` de **${targetUser.tag}**` : ''}.`,
                    ),
                ],
            });
            setTimeout(() => confirmMsg.delete().catch(() => {}), 5000);
        } catch (err) {
            Logger.error(`[purge] ${err.message}`);
            await interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed('Error', 'No se pudieron borrar los mensajes. ¿Tienen más de 14 días?'),
                ],
            });
        }
    },
};
