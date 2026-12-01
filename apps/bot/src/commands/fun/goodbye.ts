import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import welcomeService from '../../services/welcomeService.js';
import Logger from '../../utils/logger.js';

/**
 * Comando Slash: /goodbye
 * @description Sistema completo de configuración de mensajes de salida
 */
export default {
    data: new SlashCommandBuilder()
        .setName('goodbye')
        .setDescription('👋 Configura el sistema de salidas del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

        .addSubcommand((sub) => sub.setName('enable').setDescription('✅ Activar el sistema de salidas'))

        .addSubcommand((sub) => sub.setName('disable').setDescription('❌ Desactivar el sistema de salidas'))

        .addSubcommand((sub) =>
            sub
                .setName('channel')
                .setDescription('📍 Establecer el canal de salidas')
                .addChannelOption((opt) =>
                    opt
                        .setName('channel')
                        .setDescription('Canal de texto para anunciar las salidas')
                        .setRequired(true)
                        .addChannelTypes(0),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('message')
                .setDescription('💬 Configurar el mensaje de salida')
                .addStringOption((opt) =>
                    opt
                        .setName('text')
                        .setDescription('Mensaje con placeholders: {user}, {username}, {memberCount}...')
                        .setRequired(true)
                        .setMaxLength(2000),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('embed')
                .setDescription('🎨 Configurar apariencia base del embed')
                .addBooleanOption((opt) =>
                    opt.setName('enabled').setDescription('Activar o desactivar embeds').setRequired(true),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('color')
                        .setDescription('Color del embed en hexadecimal (ej: #F87171)')
                        .setRequired(false)
                        .setMaxLength(7),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('style')
                .setDescription('🖼️ Título, imagen, miniatura y pie del embed')
                .addStringOption((opt) =>
                    opt
                        .setName('titulo')
                        .setDescription('Título del embed (usa "quitar" para eliminarlo)')
                        .setMaxLength(256)
                        .setRequired(false),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('imagen')
                        .setDescription('URL de la imagen/banner (usa "quitar" para eliminarla)')
                        .setRequired(false),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('miniatura')
                        .setDescription('URL de la miniatura (vacío = avatar del usuario)')
                        .setRequired(false),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('pie')
                        .setDescription('Texto del pie del embed (usa "quitar" para el predeterminado)')
                        .setMaxLength(256)
                        .setRequired(false),
                ),
        )

        .addSubcommand((sub) => sub.setName('test').setDescription('🧪 Envía una previsualización de salida'))

        .addSubcommand((sub) =>
            sub.setName('placeholders').setDescription('🧩 Lista todos los placeholders disponibles'),
        )

        .addSubcommand((sub) => sub.setName('config').setDescription('⚙️ Ver configuración actual de salidas')),

    async execute(interaction) {
        if (!interaction.member.permissions?.has(PermissionFlagsBits.ManageGuild)) {
            return interaction.reply({
                content: '🔒 Necesitas permisos de **Administrar servidor** para usar este comando.',
                flags: 64,
            });
        }

        const subcommand = interaction.options.getSubcommand();

        try {
            switch (subcommand) {
                case 'enable':
                    return await welcomeService.enableLeave(interaction);
                case 'disable':
                    return await welcomeService.disableLeave(interaction);
                case 'channel':
                    return await welcomeService.setLeaveChannel(interaction);
                case 'message':
                    return await welcomeService.setLeaveMessage(interaction);
                case 'embed':
                    return await welcomeService.setLeaveEmbedEnabled(interaction);
                case 'style':
                    return await welcomeService.updateStyle(interaction, { scope: 'leave' });
                case 'config':
                    return await welcomeService.showLeaveConfig(interaction);
                case 'test':
                    return await testLeaveSafe(welcomeService, interaction);
                case 'placeholders':
                    return await welcomeService.showPlaceholders(interaction);
                default:
                    return interaction.reply({ content: '⚠️ Subcomando no reconocido.', flags: 64 });
            }
        } catch (error) {
            Logger.error(`Error ejecutando /goodbye ${subcommand}: ${error.message}`, {
                guildId: interaction.guildId,
                userId: interaction.user.id,
            });

            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({
                    content: '❌ Ocurrió un error al procesar tu solicitud. Revisa los logs.',
                    flags: 64,
                });
            }
        }
    },
};

// /goodbye test usa defer + editReply, seguro de llamar directo
async function testLeaveSafe(service, interaction) {
    return service.testLeave(interaction);
}
