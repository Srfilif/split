import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import welcomeService from '../../services/welcomeService.js';
import Logger from '../../utils/logger.js';

/**
 * Comando Slash: /welcome
 * @description Sistema completo de configuración de mensajes de bienvenida
 */
export default {
    /** @type {SlashCommandBuilder} */
    data: new SlashCommandBuilder()
        .setName('welcome')
        .setDescription('🎉 Configura el sistema de bienvenida del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

        .addSubcommand((sub) => sub.setName('enable').setDescription('✅ Activar el sistema de bienvenida'))

        .addSubcommand((sub) => sub.setName('disable').setDescription('❌ Desactivar el sistema de bienvenida'))

        .addSubcommand((sub) =>
            sub
                .setName('channel')
                .setDescription('📍 Establecer el canal de bienvenida')
                .addChannelOption((opt) =>
                    opt
                        .setName('channel')
                        .setDescription('Canal de texto para enviar los mensajes')
                        .setRequired(true)
                        .addChannelTypes(0),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('message')
                .setDescription('💬 Configurar el mensaje de bienvenida')
                .addStringOption((opt) =>
                    opt
                        .setName('text')
                        .setDescription('Mensaje personalizado. Placeholders: {user}, {guild}, {memberCount}...')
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
                        .setDescription('Color del embed en hexadecimal (ej: #7C5CFF)')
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

        .addSubcommand((sub) =>
            sub
                .setName('dm')
                .setDescription('✉️ Configura el mensaje directo al nuevo miembro')
                .addBooleanOption((opt) =>
                    opt.setName('activo').setDescription('Activar o desactivar el DM').setRequired(true),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('mensaje')
                        .setDescription('Mensaje del DM (placeholders soportados)')
                        .setMaxLength(2000)
                        .setRequired(false),
                ),
        )

        .addSubcommand((sub) =>
            sub
                .setName('autorole')
                .setDescription('🎭 Rol que se asigna automáticamente al entrar')
                .addRoleOption((opt) =>
                    opt.setName('rol').setDescription('Rol a asignar automáticamente').setRequired(true),
                ),
        )

        .addSubcommand((sub) => sub.setName('autorole_off').setDescription('🎭 Desactiva el autorol'))

        .addSubcommand((sub) => sub.setName('test').setDescription('🧪 Envía una previsualización de bienvenida'))

        .addSubcommand((sub) =>
            sub.setName('placeholders').setDescription('🧩 Lista todos los placeholders disponibles'),
        )

        .addSubcommand((sub) => sub.setName('config').setDescription('⚙️ Ver configuración actual de bienvenida')),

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
                    return await welcomeService.enable(interaction);
                case 'disable':
                    return await welcomeService.disable(interaction);
                case 'channel':
                    return await welcomeService.setChannel(interaction);
                case 'message':
                    return await welcomeService.setMessage(interaction);
                case 'embed':
                    return await welcomeService.setEmbedEnabled(interaction);
                case 'style':
                    return await welcomeService.updateStyle(interaction, { scope: 'welcome' });
                case 'dm':
                    return await welcomeService.setDm(interaction);
                case 'autorole':
                    return await welcomeService.setAutorole(interaction);
                case 'autorole_off':
                    return await welcomeService.clearAutorole(interaction);
                case 'config':
                    return await welcomeService.showConfig(interaction);
                case 'test':
                    return await welcomeService.testWelcome(interaction);
                case 'placeholders':
                    return await welcomeService.showPlaceholders(interaction);
                default:
                    return interaction.reply({ content: '⚠️ Subcomando no reconocido.', flags: 64 });
            }
        } catch (error) {
            Logger.error(`Error ejecutando /welcome ${subcommand}: ${error.message}`, {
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
