import { SlashCommandBuilder, ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

const PREFIX = 'shop_';

export default {
    data: new SlashCommandBuilder()
        .setName('shop')
        .setDescription('🛒 Tienda del servidor')
        .addSubcommand((sub) => sub.setName('ver').setDescription('Ver los items disponibles'))
        .addSubcommand((sub) => sub.setName('comprar').setDescription('Compra un item de la tienda')),

    async execute(interaction) {
        try {
            const enabled = await economyService.isEconomyEnabled(interaction.guildId);
            if (!enabled) {
                return interaction.reply({
                    embeds: [
                        EmbedUtils.createWarningEmbed(
                            'Economía desactivada',
                            'La economía no está activa en este servidor.',
                        ),
                    ],
                    flags: 64,
                });
            }

            const sub = interaction.options.getSubcommand();
            const { settings, items } = await economyService.getShop(interaction.guildId);

            if (sub === 'ver') {
                await interaction.deferReply();

                if (items.length === 0) {
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createInfoEmbed(
                                '🛒 Tienda vacía',
                                'El staff aún no agregó items. Usa `/economyadmin item_agregar` (ManageGuild).',
                            ),
                        ],
                    });
                }

                const lines = items.map((item) => {
                    const stock = item.stock === null ? '∞' : `${item.stock}`;
                    const role = item.roleId ? ` · <@&${item.roleId}>` : '';
                    return `**${item.name}** — ${economyService.fmt(settings, item.price)}\n> ${item.description ?? 'Sin descripción'}\n> Stock: ${stock}${role}`;
                });

                const embed = EmbedUtils.createInfoEmbed(
                    `🛒 Tienda de ${interaction.guild.name}`,
                    lines.join('\n\n'),
                ).setFooter({ text: `Compra con /shop comprar · Moneda: ${settings.currencyName}` });

                await interaction.editReply({ embeds: [embed] });
                return Logger.command(interaction.user.tag, 'shop ver', interaction.guild.name);
            }

            // ── comprar ──
            if (items.length === 0) {
                return interaction.reply({
                    embeds: [EmbedUtils.createWarningEmbed('Tienda vacía', 'No hay items disponibles para comprar.')],
                    flags: 64,
                });
            }

            const options = items.slice(0, 25).map((item) => ({
                label: item.name.slice(0, 100),
                description:
                    `${item.price.toLocaleString()} ${settings.currencyName} · ${item.stock === null ? 'stock ilimitado' : `stock: ${item.stock}`}`.slice(
                        0,
                        100,
                    ),
                value: String(item.id),
            }));

            const menu = new StringSelectMenuBuilder()
                .setCustomId(`${PREFIX}buy`)
                .setPlaceholder('Selecciona un item para comprar')
                .addOptions(options);

            await interaction.reply({
                embeds: [
                    EmbedUtils.createInfoEmbed(
                        '🛒 Comprar item',
                        `Tu saldo en mano: ${economyService.fmt(settings, (await economyService.getBalance(interaction.guildId, interaction.user.id)).user.cash)}\n\nSelecciona un item del menú:`,
                    ),
                ],
                components: [new ActionRowBuilder().addComponents(menu)],
                flags: 64,
            });
        } catch (err) {
            Logger.error(`[shop] ${err.message}`);
            const payload = {
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo cargar la tienda.')],
                flags: 64,
            };
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply(payload).catch(() => {});
            } else {
                await interaction.reply(payload).catch(() => {});
            }
        }
    },

    /** Maneja el select menu de compra (llamado desde interactionCreate) */
    async handleBuySelect(interaction) {
        const itemId = parseInt(interaction.values[0], 10);
        await interaction.deferUpdate();

        try {
            const result = await economyService.purchase(
                interaction.guildId,
                interaction.user.id,
                itemId,
                interaction.member,
            );

            await interaction.followUp({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        '🛍️ ¡Compra realizada!',
                        `Compraste **${result.item.name}** por ${economyService.fmt(result.settings, result.item.price)}\n\n💵 Nuevo saldo en mano: **${result.user.cash.toLocaleString()}**${result.item.roleId ? `\n🎁 Rol otorgado: <@&${result.item.roleId}>` : ''}`,
                    ),
                ],
                flags: 64,
            });
            Logger.command(interaction.user.tag, 'shop comprar', interaction.guild.name);
        } catch (err) {
            const messages = {
                ITEM_NO_ENCONTRADO: 'Ese item ya no existe.',
                ITEM_NO_DISPONIBLE: 'Ese item ya no está disponible.',
                SIN_STOCK: 'Se agotó el stock de ese item.',
                FONDOS_INSUFICIENTES: 'No tienes suficiente dinero en mano.',
            };
            await interaction.followUp({
                embeds: [
                    EmbedUtils.createErrorEmbed(
                        'Compra fallida',
                        messages[err.message] ?? 'No se pudo completar la compra.',
                    ),
                ],
                flags: 64,
            });
        }
    },
};
