import Logger from '../utils/logger.js';
import { measureCommand } from '../observability/metrics.js';
import { captureError } from '../observability/error-reporter.js';
import EmbedUtils from '../utils/embeds.js';
import moderationInteractions from '../handlers/moderationInteractions.js';
import ticketInteractions from '../handlers/ticketInteractions.js';
import giveawayInteractions from '../handlers/giveawayInteractions.js';
import reactionRoleInteractions from '../handlers/reactionRoleInteractions.js';
import pollInteractions from '../handlers/pollInteractions.js';
import triviaInteractions from '../handlers/triviaInteractions.js';
import suggestionInteractions from '../handlers/suggestionInteractions.js';
import shopCommand from '../commands/general/shop.js';
import formService from '../services/formService.js';
import verificationService from '../services/verificationService.js';
import roleMenuService from '../services/roleMenuService.js';

export default {
    name: 'interactionCreate',
    description: 'Maneja todas las interacciones (comandos slash, botones, modals, etc.)',

    async execute(interaction) {
        // ── Botones, select menus y modals ───────────────────────────────
        if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
            try {
                const handledByTickets = await ticketInteractions.handle(interaction);
                if (handledByTickets) return;

                if (interaction.customId.startsWith('rmenu:')) {
                    const [, menuId, roleId] = interaction.customId.split(':');
                    if (interaction.isStringSelectMenu())
                        return await roleMenuService.handleSelect(interaction, Number(menuId));
                    if (interaction.isButton() && roleId)
                        return await roleMenuService.handleButton(interaction, Number(menuId), roleId);
                }

                if (interaction.customId === 'ver:start' && interaction.isButton())
                    return await verificationService.handleStart(interaction);
                if (interaction.customId === 'ver:code' && interaction.isButton())
                    return await verificationService.handleCodeButton(interaction);
                if (interaction.customId === 'ver:codemodal' && interaction.isModalSubmit())
                    return await verificationService.handleAnswer(interaction, 'code');
                if (interaction.customId === 'ver:answer' && interaction.isModalSubmit())
                    return await verificationService.handleAnswer(interaction, 'answer');

                if (interaction.isButton() && interaction.customId.startsWith('frm:appeal:')) {
                    const [, , action, id] = interaction.customId.split(':');
                    if (action === 'approve' || action === 'reject')
                        return await formService.handleAppeal(interaction, action, Number(id));
                }

                if (await reactionRoleInteractions.handle(interaction)) return;
                if (await pollInteractions.handle(interaction)) return;
                if (await triviaInteractions.handle(interaction)) return;

                const handledByGiveaway = await giveawayInteractions.handle(interaction);
                if (handledByGiveaway) return;

                const handledBySuggestions = await suggestionInteractions.handle(interaction);
                if (handledBySuggestions) return;

                // Select menu de compra de la tienda (/shop comprar)
                if (interaction.isStringSelectMenu() && interaction.customId === 'shop_buy') {
                    return shopCommand.handleBuySelect(interaction);
                }

                await moderationInteractions.handle(interaction);
            } catch (error) {
                Logger.error(`Error en interacción (${interaction.customId ?? 'sin customId'}): ${error.message}`);
                const payload = {
                    embeds: [EmbedUtils.createErrorEmbed('Error', 'Ocurrió un error procesando la interacción.')],
                    flags: 64,
                };
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(payload).catch(() => {});
                } else {
                    await interaction.reply(payload).catch(() => {});
                }
            }
            return;
        }

        // ── Comandos slash ───────────────────────────────────────────────
        if (!interaction.isChatInputCommand()) return;

        const command = interaction.client.commands.get(interaction.commandName);

        if (!command) {
            Logger.warn(`Comando no encontrado: ${interaction.commandName}`);
            return await interaction.reply({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Comando no encontrado',
                        'Este comando no existe o no está disponible.',
                    ),
                ],
                flags: 64,
            });
        }

        // Verificar cooldown
        const userId = interaction.user.id;
        const commandName = interaction.commandName;
        const cooldownDuration = command.cooldown || 3;

        if (interaction.client.hasCooldown(userId, commandName)) {
            const remainingTime = interaction.client.getRemainingCooldown(userId, commandName);

            return await interaction.reply({
                embeds: [
                    EmbedUtils.createWarningEmbed(
                        'Cooldown activo',
                        `Debes esperar ${remainingTime} segundo(s) antes de usar este comando nuevamente.`,
                    ),
                ],
                flags: 64,
            });
        }

        try {
            // Log del comando
            const guildName = interaction.guild ? interaction.guild.name : 'DM';
            Logger.command(interaction.user.tag, commandName, guildName);

            // Ejecutar comando
            await measureCommand(commandName, () => command.execute(interaction));

            // Establecer cooldown
            interaction.client.setCooldown(userId, commandName, cooldownDuration);

            // Incrementar estadísticas
            interaction.client.incrementCommandCount();

            // Actualizar estadísticas en base de datos
        } catch (error) {
            Logger.error(`Error ejecutando comando ${commandName}: ${error.message}`);
            captureError(error, { command: commandName, guildId: interaction.guildId, userId });
            Logger.error(error.stack);

            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Error interno',
                'Ocurrió un error al ejecutar este comando. El equipo de desarrollo ha sido notificado.',
            );

            // Responder o editar según el estado de la interacción
            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({
                        embeds: [errorEmbed],
                        flags: 64,
                    });
                } else {
                    await interaction.reply({
                        embeds: [errorEmbed],
                        flags: 64,
                    });
                }
            } catch (replyError) {
                Logger.error(`Error enviando mensaje de error: ${replyError.message}`);
            }
        }
    },
};
