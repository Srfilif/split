import { SlashCommandBuilder, PermissionFlagsBits, ChannelType } from 'discord.js';
import suggestionService from '../../services/suggestionService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('suggestions')
        .setDescription('💡 Sistema de sugerencias')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sc) =>
            sc
                .setName('config')
                .setDescription('Canal donde se publican las sugerencias')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal de sugerencias')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('logs')
                .setDescription('Canal donde registrar resultados (opcional)')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal de logs (usa el mismo para quitar)')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('rol')
                .setDescription('Rol adicional que puede aprobar/rechazar')
                .addRoleOption((o) => o.setName('rol').setDescription('Rol de staff').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('auto')
                .setDescription('Auto-aprobar sugerencias sin revisión del staff')
                .addBooleanOption((o) => o.setName('activo').setDescription('¿Auto-aprobar?').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('estado')
                .setDescription('Activar o desactivar el sistema')
                .addBooleanOption((o) => o.setName('activo').setDescription('¿Sistema activado?').setRequired(true)),
        )
        .addSubcommand((sc) => sc.setName('pendientes').setDescription('Lista las sugerencias pendientes'))
        .addSubcommand((sc) => sc.setName('stats').setDescription('Estadísticas de sugerencias')),

    async execute(interaction) {
        await interaction.deferReply();
        const sub = interaction.options.getSubcommand();

        try {
            switch (sub) {
                case 'config':
                    return await _config(interaction);
                case 'logs':
                    return await _logs(interaction);
                case 'rol':
                    return await _rol(interaction);
                case 'auto':
                    return await _auto(interaction);
                case 'estado':
                    return await _estado(interaction);
                case 'pendientes':
                    return await _pendientes(interaction);
                case 'stats':
                    return await _stats(interaction);
            }
        } catch (err) {
            Logger.error(`[suggestions] ${err.message}`);
            await interaction.editReply({
                embeds: [
                    EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar la configuración de sugerencias.'),
                ],
            });
        }
    },
};

// ─────────────────────────────────────────────
// Subcomandos
// ─────────────────────────────────────────────

async function _config(interaction) {
    const channel = interaction.options.getChannel('canal');
    const me = interaction.guild.members.me;
    const perms = channel.permissionsFor(me);

    if (!perms.has(PermissionFlagsBits.ViewChannel) || !perms.has(PermissionFlagsBits.SendMessages)) {
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Sin permisos', `Necesito permisos de ver/escribir en ${channel}.`)],
        });
    }
    if (!perms.has(PermissionFlagsBits.AddReactions)) {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createErrorEmbed(
                    'Sin permisos',
                    `Necesito permiso de **añadir reacciones** en ${channel} para los votos.`,
                ),
            ],
        });
    }

    await suggestionService.updateSettings(interaction.guildId, { channelId: channel.id });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Canal configurado',
                `💡 Las sugerencias se publicarán en ${channel}.\nLos usuarios las envían con \`/suggest\`.`,
            ),
        ],
    });
}

async function _logs(interaction) {
    const channel = interaction.options.getChannel('canal');
    await suggestionService.updateSettings(interaction.guildId, { logChannelId: channel.id });
    await interaction.editReply({
        embeds: [EmbedUtils.createSuccessEmbed('Canal de logs', `📁 Los resultados se registrarán en ${channel}.`)],
    });
}

async function _rol(interaction) {
    const role = interaction.options.getRole('rol');
    if (role.managed || role.id === interaction.guild.id)
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Rol inválido', 'No puedo usar ese rol (integrado o @everyone).')],
        });

    await suggestionService.updateSettings(interaction.guildId, { staffRoleId: role.id });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed('Rol de staff', `🛡️ ${role} también podrá aprobar/rechazar sugerencias.`),
        ],
    });
}

async function _auto(interaction) {
    const auto = interaction.options.getBoolean('activo');
    await suggestionService.updateSettings(interaction.guildId, { autoApprove: auto });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Auto-aprobación',
                auto
                    ? '⚡ Las sugerencias se publican **directamente** para voto público.'
                    : '🛡️ Las sugerencias pasan por **revisión del staff** antes de publicarse.',
            ),
        ],
    });
}

async function _estado(interaction) {
    const enabled = interaction.options.getBoolean('activo');
    await suggestionService.updateSettings(interaction.guildId, { enabled });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Estado actualizado',
                enabled ? '✅ Sistema de sugerencias **activado**.' : '❌ Sistema de sugerencias **desactivado**.',
            ),
        ],
    });
}

async function _pendientes(interaction) {
    const pending = await suggestionService.listByStatus(interaction.guildId, 'PENDING', 10);

    if (pending.length === 0)
        return interaction.editReply({
            embeds: [EmbedUtils.createInfoEmbed('Sin pendientes', '*No hay sugerencias pendientes de revisión.*')],
        });

    const lines = pending.map(
        (s) =>
            `**#${s.number}** — <@${s.userId}> · <t:${Math.floor(new Date(s.createdAt).getTime() / 1000)}:R>\n> ${s.content.slice(0, 100)}${s.content.length > 100 ? '...' : ''}`,
    );

    await interaction.editReply({
        embeds: [EmbedUtils.createInfoEmbed(`🟡 Sugerencias pendientes (${pending.length})`, lines.join('\n\n'))],
    });
}

async function _stats(interaction) {
    const counts = await suggestionService.countByStatus(interaction.guildId);
    const total = counts.PENDING + counts.APPROVED + counts.REJECTED;

    await interaction.editReply({
        embeds: [
            EmbedUtils.createInfoEmbed('📊 Estadísticas de sugerencias', 'Resumen del servidor').addFields(
                { name: '🟡 Pendientes', value: `${counts.PENDING}`, inline: true },
                { name: '🟢 Aprobadas', value: `${counts.APPROVED}`, inline: true },
                { name: '🔴 Rechazadas', value: `${counts.REJECTED}`, inline: true },
                { name: '📈 Total', value: `${total}`, inline: true },
            ),
        ],
    });
}
