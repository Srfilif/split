/**
 * commands/logger.js
 * Comando /logger — Sistema avanzado de logging para servidores de Discord.
 * Requiere permiso ManageGuild.
 */

'use strict';

import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import loggerService from '../../services/loggerService.js';
import _logEvents from '../../constants/logEvents.js';
const { LOG_EVENTS } = _logEvents;

// --- Configuración de Opciones (Límite de Discord: 25) ---

// Mapeamos todos los eventos asegurando que sean strings
const allMappedChoices = LOG_EVENTS.map((e) => ({ name: String(e.name).slice(0, 100), value: String(e.value) }));

// Limitamos a 25 para los comandos individuales
const EVENT_CHOICES = allMappedChoices.slice(0, 25);

// Limitamos a 25 incluyendo la opción "ALL"
const EVENT_CHOICES_ALL = [{ name: '🌐 Todos los eventos', value: 'ALL' }, ...allMappedChoices].slice(0, 25);

export default {
    data: new SlashCommandBuilder()
        .setName('logger')
        .setDescription('📜 Sistema avanzado de logs del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

        // ── Global ──────────────────────────────────────────────────────────────
        .addSubcommandGroup((g) =>
            g
                .setName('global')
                .setDescription('⚙️ Configuración global del sistema')

                .addSubcommand((s) => s.setName('enable').setDescription('🟢 Activar el sistema de logs'))
                .addSubcommand((s) => s.setName('disable').setDescription('🔴 Desactivar el sistema de logs'))
                .addSubcommand((s) => s.setName('reset').setDescription('♻️ Eliminar toda la configuración de logs'))
                .addSubcommand((s) =>
                    s
                        .setName('options')
                        .setDescription('🔧 Opciones globales')
                        .addBooleanOption((o) =>
                            o.setName('ignore_bots').setDescription('Ignorar eventos de bots (default: true)'),
                        )
                        .addStringOption((o) =>
                            o
                                .setName('ignore_channels')
                                .setDescription('IDs de canales a ignorar (separados por comas)'),
                        )
                        .addStringOption((o) =>
                            o.setName('ignore_roles').setDescription('IDs de roles a ignorar (separados por comas)'),
                        ),
                ),
        )

        // ── Eventos ─────────────────────────────────────────────────────────────
        .addSubcommandGroup((g) =>
            g
                .setName('event')
                .setDescription('📌 Gestión de eventos individuales')

                .addSubcommand((s) =>
                    s
                        .setName('set')
                        .setDescription('⚙️ Configurar un evento de log')
                        .addStringOption((o) =>
                            o
                                .setName('event')
                                .setDescription('Evento a configurar')
                                .setRequired(true)
                                .addChoices(...EVENT_CHOICES),
                        )
                        .addChannelOption((o) =>
                            o.setName('channel').setDescription('Canal de destino').setRequired(true),
                        )
                        .addBooleanOption((o) =>
                            o.setName('embed').setDescription('Usar embed enriquecido (default: true)'),
                        )
                        .addStringOption((o) =>
                            o.setName('color').setDescription('Color HEX del embed (ej: #FF5555)').setMaxLength(7),
                        ),
                )
                .addSubcommand((s) =>
                    s
                        .setName('toggle')
                        .setDescription('🔀 Activar / desactivar un evento sin borrar su config')
                        .addStringOption((o) =>
                            o
                                .setName('event')
                                .setDescription('Evento a cambiar')
                                .setRequired(true)
                                .addChoices(...EVENT_CHOICES),
                        )
                        .addBooleanOption((o) =>
                            o.setName('enabled').setDescription('¿Activar o desactivar?').setRequired(true),
                        ),
                )
                .addSubcommand((s) =>
                    s
                        .setName('remove')
                        .setDescription('🗑️ Eliminar la configuración de un evento')
                        .addStringOption((o) =>
                            o
                                .setName('event')
                                .setDescription('Evento a eliminar')
                                .setRequired(true)
                                .addChoices(...EVENT_CHOICES),
                        ),
                ),
        )
        .addSubcommand((s) =>
            s
                .setName('setup')
                .setDescription('⚡ Configuración automática del sistema de logs')
                .addChannelOption((o) =>
                    o.setName('channel').setDescription('Canal donde enviar todos los logs (opcional)'),
                ),
        )
        // ── Ver / Probar ─────────────────────────────────────────────────────────
        .addSubcommand((s) => s.setName('view').setDescription('👀 Ver la configuración actual del sistema de logs'))
        .addSubcommand((s) =>
            s
                .setName('test')
                .setDescription('🧪 Enviar un log de prueba para uno o todos los eventos')
                .addStringOption((o) =>
                    o
                        .setName('event')
                        .setDescription('Evento a probar (o ALL para todos)')
                        .setRequired(true)
                        .addChoices(...EVENT_CHOICES_ALL),
                ),
        ),

    // ── execute ─────────────────────────────────────────────────────────────────

    async execute(interaction) {
        if (!interaction.member.permissions?.has(PermissionFlagsBits.ManageGuild)) {
            return interaction.reply({
                content: '🔒 Necesitas el permiso **Administrar Servidor**.',
                flags: 64,
            });
        }

        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand();

        try {
            // ── Global ─────────────────────────────────────────────────────────────
            if (group === 'global') {
                if (sub === 'enable') return await loggerService.enable(interaction);
                if (sub === 'disable') return await loggerService.disable(interaction);
                if (sub === 'reset') return await loggerService.resetAll(interaction);
                if (sub === 'options') return await _handleGlobalOptions(interaction);
            }

            // ── Eventos ────────────────────────────────────────────────────────────
            if (group === 'event') {
                if (sub === 'set') return await loggerService.setConfig(interaction);
                if (sub === 'toggle') return await loggerService.toggleEvent(interaction);
                if (sub === 'remove') return await loggerService.removeConfig(interaction);
            }

            // ── Raíz ───────────────────────────────────────────────────────────────
            if (sub === 'view') return await loggerService.viewConfig(interaction);
            if (sub === 'test') return await loggerService.test(interaction);
            if (sub === 'setup') return await loggerService.setup(interaction);
            return interaction.reply({ content: '❌ Subcomando no reconocido.', flags: 64 });
        } catch (err) {
            const msg = `❌ Error inesperado: \`${err.message}\``;
            if (!interaction.replied && !interaction.deferred) {
                return interaction.reply({ content: msg, flags: 64 });
            }
            return interaction.editReply({ content: msg });
        }
    },
};

// ---------------------------------------------------------------------------
// Helpers locales
// ---------------------------------------------------------------------------

async function _handleGlobalOptions(interaction) {
    const ignoreBots = interaction.options.getBoolean('ignore_bots');
    const rawChannels = interaction.options.getString('ignore_channels');
    const rawRoles = interaction.options.getString('ignore_roles');

    const options: Record<string, unknown> = {};
    if (ignoreBots !== null) options.ignoreBots = ignoreBots;
    if (rawChannels)
        options.ignoredChannels = rawChannels
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    if (rawRoles)
        options.ignoredRoles = rawRoles
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

    await loggerService.updateGlobalOptions(interaction.guild.id, options);

    return interaction.reply({
        content: '✅ Opciones globales actualizadas.',
        flags: 64,
    });
}
