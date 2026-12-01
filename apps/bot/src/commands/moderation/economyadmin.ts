import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import economyService from '../../services/economyService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('economyadmin')
        .setDescription('⚙️ Administración de la economía')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

        .addSubcommand((sub) =>
            sub
                .setName('dar')
                .setDescription('Da dinero a un usuario')
                .addUserOption((o) => o.setName('usuario').setDescription('Destinatario').setRequired(true))
                .addIntegerOption((o) =>
                    o
                        .setName('cantidad')
                        .setDescription('Cantidad')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(1000000),
                )
                .addStringOption((o) => o.setName('razon').setDescription('Motivo (opcional)').setRequired(false)),
        )

        .addSubcommand((sub) =>
            sub
                .setName('quitar')
                .setDescription('Quita dinero a un usuario')
                .addUserOption((o) => o.setName('usuario').setDescription('Destinatario').setRequired(true))
                .addIntegerOption((o) =>
                    o
                        .setName('cantidad')
                        .setDescription('Cantidad')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(1000000),
                )
                .addStringOption((o) => o.setName('razon').setDescription('Motivo (opcional)').setRequired(false)),
        )

        .addSubcommand((sub) =>
            sub
                .setName('reset')
                .setDescription('Resetea el balance de un usuario')
                .addUserOption((o) => o.setName('usuario').setDescription('Usuario a resetear').setRequired(true)),
        )

        .addSubcommand((sub) =>
            sub
                .setName('item_agregar')
                .setDescription('Agrega un item a la tienda')
                .addStringOption((o) =>
                    o.setName('nombre').setDescription('Nombre del item').setRequired(true).setMaxLength(50),
                )
                .addIntegerOption((o) =>
                    o.setName('precio').setDescription('Precio').setRequired(true).setMinValue(1).setMaxValue(1000000),
                )
                .addStringOption((o) =>
                    o
                        .setName('descripcion')
                        .setDescription('Descripción (opcional)')
                        .setRequired(false)
                        .setMaxLength(200),
                )
                .addRoleOption((o) =>
                    o.setName('rol').setDescription('Rol que se otorga al comprar (opcional)').setRequired(false),
                )
                .addIntegerOption((o) =>
                    o.setName('stock').setDescription('Stock (vacío = ilimitado)').setRequired(false).setMinValue(0),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('item_quitar')
                .setDescription('Elimina un item de la tienda')
                .addIntegerOption((o) =>
                    o.setName('id').setDescription('ID del item (ver con item_list)').setRequired(true),
                ),
        )

        .addSubcommand((sub) => sub.setName('item_list').setDescription('Lista todos los items (incluye agotados)'))

        .addSubcommand((sub) =>
            sub
                .setName('item_toggle')
                .setDescription('Activa/desactiva un item sin borrarlo')
                .addIntegerOption((o) => o.setName('id').setDescription('ID del item').setRequired(true)),
        )

        .addSubcommand((sub) => sub.setName('config').setDescription('Ver la configuración actual de economía'))

        .addSubcommand((sub) =>
            sub
                .setName('moneda')
                .setDescription('Cambia nombre y emoji de la moneda')
                .addStringOption((o) =>
                    o.setName('nombre').setDescription('Nombre (ej: gemas)').setRequired(true).setMaxLength(20),
                )
                .addStringOption((o) =>
                    o.setName('emoji').setDescription('Emoji (ej: 💎)').setRequired(true).setMaxLength(8),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('daily_config')
                .setDescription('Configura la recompensa diaria')
                .addIntegerOption((o) =>
                    o
                        .setName('base')
                        .setDescription('Cantidad base')
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(100000),
                )
                .addIntegerOption((o) =>
                    o
                        .setName('bonus_racha')
                        .setDescription('Bonus por día de racha')
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(10000),
                )
                .addIntegerOption((o) =>
                    o
                        .setName('bonus_max')
                        .setDescription('Tope del bonus de racha')
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(100000),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('work_config')
                .setDescription('Configura el trabajo')
                .addIntegerOption((o) =>
                    o.setName('min').setDescription('Pago mínimo').setRequired(true).setMinValue(0).setMaxValue(100000),
                )
                .addIntegerOption((o) =>
                    o.setName('max').setDescription('Pago máximo').setRequired(true).setMinValue(1).setMaxValue(100000),
                )
                .addIntegerOption((o) =>
                    o
                        .setName('cooldown')
                        .setDescription('Cooldown en minutos')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(1440),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('estado')
                .setDescription('Activa o desactiva la economía')
                .addBooleanOption((o) => o.setName('activo').setDescription('¿Economía activa?').setRequired(true)),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const sub = interaction.options.getSubcommand();
            const guildId = interaction.guildId;

            switch (sub) {
                // ── Dinero ─────────────────────────────
                case 'dar':
                case 'quitar': {
                    const target = interaction.options.getUser('usuario');
                    const amount = interaction.options.getInteger('cantidad');
                    const reason = interaction.options.getString('razon');
                    const signed = sub === 'dar' ? amount : -amount;

                    const result = await economyService.adminAdjust(
                        guildId,
                        interaction.user.id,
                        target.id,
                        signed,
                        reason,
                    );
                    if (result.error) {
                        return interaction.editReply({
                            embeds: [
                                EmbedUtils.createErrorEmbed(
                                    'Operación fallida',
                                    result.error === 'FONDOS_INSUFICIENTES'
                                        ? 'El usuario no tiene suficiente dinero en mano para quitarle esa cantidad.'
                                        : 'Cantidad inválida.',
                                ),
                            ],
                        });
                    }

                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                sub === 'dar' ? '💰 Dinero otorgado' : '🔻 Dinero retirado',
                                `${target} ahora tiene ${economyService.fmt(result.settings, result.user.cash)} en mano.${reason ? `\n\n📝 Razón: ${reason}` : ''}`,
                            ),
                        ],
                    });
                }

                case 'reset': {
                    const target = interaction.options.getUser('usuario');
                    await economyService.adminReset(guildId, target.id);
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed('Balance reseteado', `El balance de ${target} volvió a 0.`),
                        ],
                    });
                }

                // ── Items ─────────────────────────────
                case 'item_agregar': {
                    const settings = await economyService.getSettings(guildId);
                    const item = await economyService.createItem({
                        guildId,
                        settingsId: settings.id,
                        name: interaction.options.getString('nombre'),
                        description: interaction.options.getString('descripcion'),
                        price: interaction.options.getInteger('precio'),
                        roleId: interaction.options.getRole('rol')?.id ?? null,
                        stock: interaction.options.getInteger('stock'),
                    });
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                'Item agregado',
                                `**${item.name}** (ID \`${item.id}\`) — ${economyService.fmt(settings, item.price)}${item.roleId ? `\n🎁 Otorga <@&${item.roleId}>` : ''}\nStock: ${item.stock === null ? 'ilimitado' : item.stock}`,
                            ),
                        ],
                    });
                }

                case 'item_quitar': {
                    const id = interaction.options.getInteger('id');
                    const deleted = await economyService.deleteItem(guildId, id);
                    if (deleted.count === 0) {
                        return interaction.editReply({
                            embeds: [
                                EmbedUtils.createErrorEmbed(
                                    'No encontrado',
                                    `No existe un item con ID \`${id}\` en este servidor.`,
                                ),
                            ],
                        });
                    }
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed('Item eliminado', `Item \`${id}\` eliminado de la tienda.`),
                        ],
                    });
                }

                case 'item_list': {
                    const settings = await economyService.getSettings(guildId);
                    const items = await economyService.getItems(guildId, false);
                    if (items.length === 0) {
                        return interaction.editReply({
                            embeds: [
                                EmbedUtils.createInfoEmbed(
                                    'Sin items',
                                    'La tienda está vacía. Agrega items con `/economyadmin item_agregar`.',
                                ),
                            ],
                        });
                    }
                    const lines = items.map(
                        (it) =>
                            `\`${it.id}\` **${it.name}** — ${economyService.fmt(settings, it.price)} · ${it.available ? '✅' : '⛔'} · stock: ${it.stock === null ? '∞' : it.stock} · vendidos: ${it.purchases}${it.roleId ? ` · <@&${it.roleId}>` : ''}`,
                    );
                    return interaction.editReply({
                        embeds: [EmbedUtils.createInfoEmbed('🛒 Items de la tienda', lines.join('\n'))],
                    });
                }

                case 'item_toggle': {
                    const id = interaction.options.getInteger('id');
                    const item = await economyService.getItem(guildId, id);
                    if (!item) {
                        return interaction.editReply({
                            embeds: [
                                EmbedUtils.createErrorEmbed('No encontrado', `No existe un item con ID \`${id}\`.`),
                            ],
                        });
                    }
                    await economyService.updateItem(guildId, id, { available: !item.available });
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                'Item actualizado',
                                `**${item.name}** ahora está ${item.available ? '⛔ desactivado' : '✅ activo'}.`,
                            ),
                        ],
                    });
                }

                // ── Config ────────────────────────────
                case 'config': {
                    const s = await economyService.getSettings(guildId);
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createInfoEmbed(
                                '⚙️ Configuración de economía',
                                `**Estado:** ${s.enabled ? '✅ activa' : '⛔ desactivada'}\n` +
                                    `**Moneda:** ${s.currencyEmoji} ${s.currencyName}\n` +
                                    `**Saldo inicial:** ${s.startBalance}\n` +
                                    `**Daily:** base ${s.dailyBase} · +${s.dailyStreakBonus}/racha (máx +${s.dailyMaxBonus})\n` +
                                    `**Work:** ${s.workMin}–${s.workMax} · cooldown ${Math.round(s.workCooldown / 60)} min`,
                            ),
                        ],
                    });
                }

                case 'moneda': {
                    const name = interaction.options.getString('nombre');
                    const emoji = interaction.options.getString('emoji');
                    await economyService.updateSettings(guildId, { currencyName: name, currencyEmoji: emoji });
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                'Moneda actualizada',
                                `La moneda ahora es ${emoji} **${name}**.`,
                            ),
                        ],
                    });
                }

                case 'daily_config': {
                    await economyService.updateSettings(guildId, {
                        dailyBase: interaction.options.getInteger('base'),
                        dailyStreakBonus: interaction.options.getInteger('bonus_racha'),
                        dailyMaxBonus: interaction.options.getInteger('bonus_max'),
                    });
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                'Daily configurado',
                                'Los valores se aplican a partir del próximo reclamo.',
                            ),
                        ],
                    });
                }

                case 'work_config': {
                    const min = interaction.options.getInteger('min');
                    const max = interaction.options.getInteger('max');
                    if (max < min) {
                        return interaction.editReply({
                            embeds: [
                                EmbedUtils.createErrorEmbed(
                                    'Valores inválidos',
                                    'El pago máximo no puede ser menor al mínimo.',
                                ),
                            ],
                        });
                    }
                    await economyService.updateSettings(guildId, {
                        workMin: min,
                        workMax: max,
                        workCooldown: interaction.options.getInteger('cooldown') * 60,
                    });
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                'Work configurado',
                                `Pago ${min}–${max} · cooldown ${interaction.options.getInteger('cooldown')} min.`,
                            ),
                        ],
                    });
                }

                case 'estado': {
                    const active = interaction.options.getBoolean('activo');
                    await economyService.updateSettings(guildId, { enabled: active });
                    return interaction.editReply({
                        embeds: [
                            EmbedUtils.createSuccessEmbed(
                                'Economía actualizada',
                                `La economía está ${active ? '✅ activa' : '⛔ desactivada'}.`,
                            ),
                        ],
                    });
                }
            }
        } catch (err) {
            Logger.error(`[economyadmin] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo completar la operación.')],
            });
        }
    },
};
