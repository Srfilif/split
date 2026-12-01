import { SlashCommandBuilder, PermissionFlagsBits, ChannelType } from 'discord.js';
import ticketService from '../../services/ticketService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('🎫 Sistema de tickets de soporte')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sc) =>
            sc
                .setName('panel')
                .setDescription('Publica el panel de tickets en un canal')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal donde publicar el panel')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                ),
        )
        .addSubcommand((sc) => sc.setName('mostrar').setDescription('Ver la configuración actual del sistema'))
        .addSubcommand((sc) =>
            sc
                .setName('estado')
                .setDescription('Activar o desactivar el sistema de tickets')
                .addBooleanOption((o) => o.setName('activo').setDescription('¿Sistema activado?').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('categoria')
                .setDescription('Categoría donde se crean los tickets (vacío = sin categoría)')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Categoría destino')
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('transcript')
                .setDescription('Canal donde publicar los transcripts al cerrar')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal de transcripts')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('soporte_rol')
                .setDescription('Rol con acceso a todos los tickets (además del staff con ManageMessages)')
                .addRoleOption((o) => o.setName('rol').setDescription('Rol de soporte').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('panel_texto')
                .setDescription('Personaliza el título y descripción del panel')
                .addStringOption((o) =>
                    o.setName('titulo').setDescription('Título del panel').setMaxLength(100).setRequired(false),
                )
                .addStringOption((o) =>
                    o
                        .setName('descripcion')
                        .setDescription('Descripción del panel')
                        .setMaxLength(500)
                        .setRequired(false),
                ),
        )
        .addSubcommand((sc) => sc.setName('abiertos').setDescription('Lista los tickets actualmente abiertos')),

    async execute(interaction) {
        await interaction.deferReply();
        const sub = interaction.options.getSubcommand();

        try {
            switch (sub) {
                case 'panel':
                    return await _panel(interaction);
                case 'mostrar':
                    return await _show(interaction);
                case 'estado':
                    return await _setEnabled(interaction);
                case 'categoria':
                    return await _setCategory(interaction);
                case 'transcript':
                    return await _setTranscript(interaction);
                case 'soporte_rol':
                    return await _setSupportRole(interaction);
                case 'panel_texto':
                    return await _setPanelText(interaction);
                case 'abiertos':
                    return await _listOpen(interaction);
            }
        } catch (err) {
            Logger.error(`[ticket] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar la configuración de tickets.')],
            });
        }
    },
};

// ─────────────────────────────────────────────
// Subcomandos
// ─────────────────────────────────────────────

async function _panel(interaction) {
    const channel = interaction.options.getChannel('canal');
    const settings = await ticketService.getSettings(interaction.guildId);

    if (!settings.enabled) {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createWarningEmbed(
                    'Sistema desactivado',
                    'El sistema de tickets está desactivado. Actívalo primero con `/ticket estado activo:True`.',
                ),
            ],
        });
    }

    // Permisos del bot en el canal del panel
    const me = interaction.guild.members.me;
    const perms = channel.permissionsFor(me);
    if (!perms.has(PermissionFlagsBits.ViewChannel) || !perms.has(PermissionFlagsBits.SendMessages)) {
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Sin permisos', `No tengo permisos de ver/escribir en ${channel}.`)],
        });
    }

    await ticketService.postPanel(channel, settings);

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed('Panel publicado', `🎫 El panel de tickets fue publicado en ${channel}.`),
        ],
    });
}

async function _show(interaction) {
    const s = await ticketService.getSettings(interaction.guildId);

    await interaction.editReply({
        embeds: [
            EmbedUtils.createInfoEmbed('🎫 Configuración de tickets', 'Estado actual del sistema').addFields(
                { name: '🔘 Estado', value: s.enabled ? '✅ Activado' : '❌ Desactivado', inline: true },
                { name: '📁 Categoría', value: s.categoryId ? `<#${s.categoryId}>` : '*Sin categoría*', inline: true },
                {
                    name: '📁 Canal de transcripts',
                    value: s.transcriptChannelId ? `<#${s.transcriptChannelId}>` : '*No configurado*',
                    inline: true,
                },
                {
                    name: '🛡️ Rol de soporte',
                    value: s.supportRoleId ? `<@&${s.supportRoleId}>` : '*Solo staff*',
                    inline: true,
                },
                { name: '#️⃣ Tickets creados', value: `${s.ticketCounter}`, inline: true },
                { name: '📝 Título del panel', value: s.panelTitle, inline: false },
                { name: '📄 Descripción', value: s.panelDescription, inline: false },
            ),
        ],
    });
}

async function _setEnabled(interaction) {
    const enabled = interaction.options.getBoolean('activo');
    await ticketService.updateSettings(interaction.guildId, { enabled });

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Estado actualizado',
                enabled
                    ? '✅ Sistema de tickets **activado**. Publica el panel con `/ticket panel`.'
                    : '❌ Sistema de tickets **desactivado**.',
            ),
        ],
    });
}

async function _setCategory(interaction) {
    const channel = interaction.options.getChannel('canal');
    await ticketService.updateSettings(interaction.guildId, { categoryId: channel?.id ?? null });

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Categoría actualizada',
                channel
                    ? `📁 Los tickets se crearán en la categoría ${channel}.`
                    : '📁 Los tickets se crearán **sin categoría**.',
            ),
        ],
    });
}

async function _setTranscript(interaction) {
    const channel = interaction.options.getChannel('canal');
    await ticketService.updateSettings(interaction.guildId, { transcriptChannelId: channel.id });

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed('Canal de transcripts', `📁 Los transcripts se publicarán en ${channel}.`),
        ],
    });
}

async function _setSupportRole(interaction) {
    const role = interaction.options.getRole('rol');

    if (role.managed || role.id === interaction.guild.id)
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Rol inválido', 'No puedo usar ese rol (integrado o @everyone).')],
        });

    await ticketService.updateSettings(interaction.guildId, { supportRoleId: role.id });

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Rol de soporte',
                `🛡️ ${role} tendrá acceso a todos los tickets y podrá reclamarlos.`,
            ),
        ],
    });
}

async function _setPanelText(interaction) {
    const title = interaction.options.getString('titulo');
    const description = interaction.options.getString('descripcion');

    if (!title && !description)
        return interaction.editReply({
            embeds: [
                EmbedUtils.createErrorEmbed('Faltan datos', 'Especifica al menos un `titulo` o una `descripcion`.'),
            ],
        });

    const data: Record<string, unknown> = {};
    if (title) data.panelTitle = title;
    if (description) data.panelDescription = description;
    await ticketService.updateSettings(interaction.guildId, data);

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Panel actualizado',
                'Usa `/ticket panel` para volver a publicarlo con el nuevo texto.',
            ),
        ],
    });
}

async function _listOpen(interaction) {
    const tickets = await ticketService.listOpen(interaction.guildId);

    if (tickets.length === 0)
        return interaction.editReply({
            embeds: [EmbedUtils.createInfoEmbed('Tickets abiertos', '*No hay tickets abiertos en este momento.*')],
        });

    const lines = tickets.map((t) => {
        const claim = t.claimedBy ? ` · ✋ <@${t.claimedBy}>` : '';
        return `**#${String(t.ticketNumber).padStart(4, '0')}** — <@${t.userId}> · <#${t.channelId}>${claim} · <t:${Math.floor(new Date(t.createdAt).getTime() / 1000)}:R>`;
    });

    await interaction.editReply({
        embeds: [EmbedUtils.createInfoEmbed(`🎫 Tickets abiertos (${tickets.length})`, lines.join('\n'))],
    });
}
