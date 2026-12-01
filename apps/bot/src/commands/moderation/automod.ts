import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import automodService from '../../services/automodService.js';
import ModerationService from '../../services/ModerationService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

const MODULES = [
    { name: '📨 Anti-invites', value: 'antiInvite' },
    { name: '🔗 Anti-links', value: 'antiLinks' },
    { name: '🤬 Filtro de palabras', value: 'antiWords' },
    { name: '⚡ Anti-spam', value: 'antiSpam' },
    { name: '📣 Anti-menciones', value: 'antiMention' },
    { name: '😀 Anti-mass-emoji', value: 'antiMassEmoji' },
];

const ACTIONS = [
    { name: '🗑️ Solo borrar mensaje', value: 'DELETE' },
    { name: '⏱️ Borrar + Timeout', value: 'TIMEOUT' },
    { name: '👢 Borrar + Kick', value: 'KICK' },
    { name: '🔨 Borrar + Ban', value: 'BAN' },
];

export default {
    data: new SlashCommandBuilder()
        .setName('automod')
        .setDescription('⚙️ Configura el sistema de auto-moderación del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

        // ── Motor de mensajes ──
        .addSubcommand((sub) =>
            sub.setName('estado').setDescription('Ver la configuración completa del motor de auto-moderación'),
        )
        .addSubcommand((sub) =>
            sub
                .setName('motor')
                .setDescription('Activar o desactivar el motor de auto-moderación')
                .addBooleanOption((opt) => opt.setName('activo').setDescription('Estado del motor').setRequired(true)),
        )
        .addSubcommand((sub) =>
            sub
                .setName('modulo')
                .setDescription('Activar o desactivar un módulo específico')
                .addStringOption((opt) =>
                    opt
                        .setName('modulo')
                        .setDescription('Módulo a configurar')
                        .setRequired(true)
                        .addChoices(...MODULES),
                )
                .addBooleanOption((opt) => opt.setName('activo').setDescription('Estado del módulo').setRequired(true)),
        )
        .addSubcommand((sub) =>
            sub
                .setName('accion')
                .setDescription('Acción al detectar una violación')
                .addStringOption((opt) =>
                    opt
                        .setName('accion')
                        .setDescription('Acción a aplicar')
                        .setRequired(true)
                        .addChoices(...ACTIONS),
                )
                .addIntegerOption((opt) =>
                    opt
                        .setName('timeout_segundos')
                        .setDescription('Duración del timeout en segundos (solo para TIMEOUT)')
                        .setMinValue(60)
                        .setMaxValue(2419200),
                ),
        )
        .addSubcommand((sub) =>
            sub
                .setName('limites')
                .setDescription('Ajustar los umbrales de detección')
                .addIntegerOption((opt) =>
                    opt
                        .setName('spam_mensajes')
                        .setDescription('Mensajes que disparan anti-spam (3-20)')
                        .setMinValue(3)
                        .setMaxValue(20),
                )
                .addIntegerOption((opt) =>
                    opt
                        .setName('spam_ventana')
                        .setDescription('Ventana de spam en segundos (2-60)')
                        .setMinValue(2)
                        .setMaxValue(60),
                )
                .addIntegerOption((opt) =>
                    opt
                        .setName('max_menciones')
                        .setDescription('Menciones permitidas por mensaje (2-20)')
                        .setMinValue(2)
                        .setMaxValue(20),
                )
                .addIntegerOption((opt) =>
                    opt
                        .setName('max_emojis')
                        .setDescription('Emojis permitidos por mensaje (3-50)')
                        .setMinValue(3)
                        .setMaxValue(50),
                ),
        )

        // ── Palabras ──
        .addSubcommand((sub) =>
            sub
                .setName('palabras')
                .setDescription('Gestionar el filtro de palabras baneadas')
                .addStringOption((opt) =>
                    opt
                        .setName('operacion')
                        .setDescription('Operación')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Ver lista', value: 'ver' },
                            { name: 'Agregar (separadas por coma)', value: 'agregar' },
                            { name: 'Quitar', value: 'quitar' },
                            { name: 'Limpiar todo', value: 'limpiar' },
                        ),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('palabras')
                        .setDescription('Palabra(s) — separadas por coma para agregar')
                        .setMaxLength(500),
                ),
        )

        // ── Whitelist ──
        .addSubcommand((sub) =>
            sub
                .setName('whitelist')
                .setDescription('Dominios e invites permitidos')
                .addStringOption((opt) =>
                    opt
                        .setName('tipo')
                        .setDescription('Qué lista gestionar')
                        .setRequired(true)
                        .addChoices(
                            { name: '🔗 Dominios de links', value: 'links' },
                            { name: '📨 IDs de guilds con invites permitidas', value: 'invites' },
                        ),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('operacion')
                        .setDescription('Operación')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Ver lista', value: 'ver' },
                            { name: 'Agregar', value: 'agregar' },
                            { name: 'Quitar', value: 'quitar' },
                        ),
                )
                .addStringOption((opt) =>
                    opt.setName('valor').setDescription('Dominio (ej. youtube.com) o ID de guild'),
                ),
        )

        // ── Excepciones ──
        .addSubcommand((sub) =>
            sub
                .setName('exenciones')
                .setDescription('Roles y canales ignorados por el automod')
                .addStringOption((opt) =>
                    opt
                        .setName('tipo')
                        .setDescription('Qué lista gestionar')
                        .setRequired(true)
                        .addChoices({ name: '👤 Roles', value: 'roles' }, { name: '📺 Canales', value: 'canales' }),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('operacion')
                        .setDescription('Operación')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Ver lista', value: 'ver' },
                            { name: 'Agregar', value: 'agregar' },
                            { name: 'Quitar', value: 'quitar' },
                            { name: 'Limpiar todo', value: 'limpiar' },
                        ),
                )
                .addRoleOption((opt) => opt.setName('rol').setDescription('Rol (para tipo roles)'))
                .addChannelOption((opt) => opt.setName('canal').setDescription('Canal (para tipo canales)')),
        )

        // ── Logs y strikes ──
        .addSubcommand((sub) =>
            sub
                .setName('logs')
                .setDescription('Canal donde se registran las violaciones (sin canal = desactivar)')
                .addChannelOption((opt) => opt.setName('canal').setDescription('Canal de logs del automod')),
        )
        .addSubcommand((sub) =>
            sub
                .setName('strikes')
                .setDescription('Ver strikes de automod (de todos o de un usuario)')
                .addUserOption((opt) => opt.setName('usuario').setDescription('Filtrar por usuario')),
        )
        .addSubcommand((sub) =>
            sub
                .setName('strikes_limpiar')
                .setDescription('Borrar los strikes de un usuario')
                .addUserOption((opt) => opt.setName('usuario').setDescription('Usuario a limpiar').setRequired(true)),
        )

        // ── Sistema de warns (legacy, auto-acción por warns acumulados) ──
        .addSubcommand((sub) =>
            sub
                .setName('warns')
                .setDescription('Configurar la auto-acción por warns acumulados')
                .addIntegerOption((opt) =>
                    opt
                        .setName('warn_limit')
                        .setDescription('Número de warns antes de la auto-acción (1-20)')
                        .setMinValue(1)
                        .setMaxValue(20),
                )
                .addStringOption((opt) =>
                    opt
                        .setName('auto_accion')
                        .setDescription('Acción automática al superar el límite')
                        .addChoices(
                            { name: '⏱️ Timeout', value: 'TIMEOUT' },
                            { name: '👢 Kick', value: 'KICK' },
                            { name: '🔨 Ban', value: 'BAN' },
                        ),
                )
                .addIntegerOption((opt) =>
                    opt
                        .setName('duracion_timeout')
                        .setDescription('Duración del timeout en segundos (solo TIMEOUT)')
                        .setMinValue(60)
                        .setMaxValue(604800),
                ),
        ),

    async execute(interaction) {
        await interaction.deferReply({ flags: 64 });
        const sub = interaction.options.getSubcommand();

        try {
            switch (sub) {
                case 'estado':
                    return await _estado(interaction);
                case 'motor':
                    return await _motor(interaction);
                case 'modulo':
                    return await _modulo(interaction);
                case 'accion':
                    return await _accion(interaction);
                case 'limites':
                    return await _limites(interaction);
                case 'palabras':
                    return await _palabras(interaction);
                case 'whitelist':
                    return await _whitelist(interaction);
                case 'exenciones':
                    return await _exenciones(interaction);
                case 'logs':
                    return await _logs(interaction);
                case 'strikes':
                    return await _strikes(interaction);
                case 'strikes_limpiar':
                    return await _strikesLimpiar(interaction);
                case 'warns':
                    return await _warns(interaction);
            }
        } catch (err) {
            Logger.error(`[automod] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', `No se pudo completar la operación: ${err.message}`)],
            });
        }
    },
};

// ═══════════════════════════════════════════
// HANDLERS
// ═══════════════════════════════════════════

const MODULE_LABEL = Object.fromEntries(MODULES.map((m) => [m.value, m.name]));

function _fmtList(json) {
    const arr = automodService._parse(json);
    return arr.length ? arr.map((v) => `\`${v}\``).join(', ') : '—';
}

async function _estado(interaction) {
    const s = await automodService.getSettings(interaction.guildId);

    const embed = EmbedUtils.createInfoEmbed(
        '⚙️ Auto-Moderación',
        `Motor: ${s.enabled ? '🟢 **ACTIVO**' : '🔴 **INACTIVO**'} — Acción: **${s.action}**${
            s.action === 'TIMEOUT' ? ` (${s.timeoutSeconds}s)` : ''
        }`,
    ).addFields(
        {
            name: 'Módulos',
            value: MODULES.map((m) => `${s[m.value] ? '✅' : '❌'} ${m.name}`).join('\n'),
            inline: true,
        },
        {
            name: 'Límites',
            value:
                `⚡ Spam: ${s.spamMessages} msgs / ${s.spamWindowSec}s\n` +
                `📣 Menciones: máx ${s.maxMentions}\n` +
                `😀 Emojis: máx ${s.maxEmojis}`,
            inline: true,
        },
        { name: '🤬 Palabras baneadas', value: _fmtList(s.bannedWords).slice(0, 1024), inline: false },
        {
            name: '🔓 Whitelist',
            value: `Links: ${_fmtList(s.whitelistLinks)}\nInvites (guilds): ${_fmtList(s.whitelistInvites)}`,
            inline: true,
        },
        {
            name: '🛡️ Exenciones',
            value: `Roles: ${_fmtList(s.exemptRoles)}\nCanales: ${_fmtList(s.exemptChannels)}`,
            inline: true,
        },
        { name: '📋 Logs', value: s.logChannelId ? `<#${s.logChannelId}>` : '—', inline: true },
    );

    await interaction.editReply({ embeds: [embed] });
}

async function _motor(interaction) {
    const activo = interaction.options.getBoolean('activo');
    await automodService.updateSettings(interaction.guildId, { enabled: activo });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Motor de Auto-Moderación',
                activo ? '🟢 El motor está ahora **activo**.' : '🔴 El motor está ahora **inactivo**.',
            ),
        ],
    });
}

async function _modulo(interaction) {
    const modulo = interaction.options.getString('modulo');
    const activo = interaction.options.getBoolean('activo');
    await automodService.updateSettings(interaction.guildId, { [modulo]: activo });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Módulo actualizado',
                `${MODULE_LABEL[modulo]}: ${activo ? '✅ activado' : '❌ desactivado'}`,
            ),
        ],
    });
}

async function _accion(interaction) {
    const accion = interaction.options.getString('accion');
    const timeout = interaction.options.getInteger('timeout_segundos');

    if (timeout !== null && accion !== 'TIMEOUT') {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createErrorEmbed(
                    'Configuración inválida',
                    'El timeout solo aplica con la acción **TIMEOUT**.',
                ),
            ],
        });
    }

    const data: Record<string, unknown> = { action: accion };
    if (timeout !== null) data.timeoutSeconds = timeout;
    await automodService.updateSettings(interaction.guildId, data);

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Acción actualizada',
                `Nueva acción: **${accion}**${timeout ? ` (${timeout}s de timeout)` : ''}`,
            ),
        ],
    });
}

async function _limites(interaction) {
    const data: Record<string, unknown> = {};
    const spamMsgs = interaction.options.getInteger('spam_mensajes');
    const spamWin = interaction.options.getInteger('spam_ventana');
    const maxMentions = interaction.options.getInteger('max_menciones');
    const maxEmojis = interaction.options.getInteger('max_emojis');

    if (spamMsgs !== null) data.spamMessages = spamMsgs;
    if (spamWin !== null) data.spamWindowSec = spamWin;
    if (maxMentions !== null) data.maxMentions = maxMentions;
    if (maxEmojis !== null) data.maxEmojis = maxEmojis;

    if (Object.keys(data).length === 0) {
        return interaction.editReply({
            embeds: [EmbedUtils.createWarningEmbed('Sin cambios', 'No pasaste ningún límite que actualizar.')],
        });
    }

    await automodService.updateSettings(interaction.guildId, data);
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed('Límites actualizados', 'Los umbrales de detección han sido guardados.'),
        ],
    });
}

async function _palabras(interaction) {
    const op = interaction.options.getString('operacion');
    const input = interaction.options.getString('palabras');
    const current = automodService._parse((await automodService.getSettings(interaction.guildId)).bannedWords);

    if (op === 'ver') {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    '🤬 Palabras baneadas',
                    current.length ? current.map((w) => `\`${w}\``).join(', ') : '—',
                ),
            ],
        });
    }
    if (op === 'limpiar') {
        await automodService.updateSettings(interaction.guildId, { bannedWords: '[]' });
        return interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed('Lista limpiada', 'Se eliminaron todas las palabras baneadas.')],
        });
    }
    if (!input) {
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Falta la palabra', 'Debes indicar el campo `palabras`.')],
        });
    }

    if (op === 'agregar') {
        const nuevas = input
            .split(',')
            .map((w) => w.trim().toLowerCase())
            .filter(Boolean);
        const merged = [...new Set([...current, ...nuevas])];
        await automodService.updateSettings(interaction.guildId, { bannedWords: JSON.stringify(merged) });
        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Palabras agregadas',
                    `${nuevas.length} palabra(s) añadidas. Total: **${merged.length}**`,
                ),
            ],
        });
    }

    // quitar
    const quitar = input
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean);
    const filtered = current.filter((w) => !quitar.includes(w.toLowerCase()));
    await automodService.updateSettings(interaction.guildId, { bannedWords: JSON.stringify(filtered) });
    return interaction.editReply({
        embeds: [EmbedUtils.createSuccessEmbed('Palabras quitadas', `Restantes: **${filtered.length}**`)],
    });
}

async function _whitelist(interaction) {
    const tipo = interaction.options.getString('tipo');
    const op = interaction.options.getString('operacion');
    const valor = interaction.options.getString('valor')?.trim();
    const settings = await automodService.getSettings(interaction.guildId);
    const field = tipo === 'links' ? 'whitelistLinks' : 'whitelistInvites';
    const current = automodService._parse(settings[field]);

    if (op === 'ver') {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    '🔓 Whitelist',
                    `${tipo === 'links' ? 'Dominios permitidos' : 'Guilds con invites permitidas'}: ${_fmtList(settings[field])}`,
                ),
            ],
        });
    }
    if (!valor) {
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Falta el valor', 'Debes indicar el campo `valor`.')],
        });
    }

    let updated;
    if (op === 'agregar') {
        if (current.includes(valor)) {
            return interaction.editReply({
                embeds: [EmbedUtils.createWarningEmbed('Ya existe', `\`${valor}\` ya está en la lista.`)],
            });
        }
        updated = [...current, valor];
    } else {
        updated = current.filter((v) => v !== valor);
    }

    await automodService.updateSettings(interaction.guildId, { [field]: JSON.stringify(updated) });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed('Whitelist actualizada', `Operación **${op}** aplicada a \`${valor}\`.`),
        ],
    });
}

async function _exenciones(interaction) {
    const tipo = interaction.options.getString('tipo');
    const op = interaction.options.getString('operacion');
    const rol = interaction.options.getRole('rol');
    const canal = interaction.options.getChannel('canal');
    const field = tipo === 'roles' ? 'exemptRoles' : 'exemptChannels';
    const settings = await automodService.getSettings(interaction.guildId);
    const current = automodService._parse(settings[field]);

    if (op === 'ver') {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    '🛡️ Exenciones',
                    `${tipo === 'roles' ? 'Roles ignorados' : 'Canales ignorados'}: ${_fmtList(settings[field])}`,
                ),
            ],
        });
    }
    if (op === 'limpiar') {
        await automodService.updateSettings(interaction.guildId, { [field]: '[]' });
        return interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed('Lista limpiada', 'Se eliminaron todas las exenciones.')],
        });
    }

    const targetId = tipo === 'roles' ? rol?.id : canal?.id;
    if (!targetId) {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createErrorEmbed(
                    'Falta el objetivo',
                    tipo === 'roles' ? 'Debes indicar un `rol`.' : 'Debes indicar un `canal`.',
                ),
            ],
        });
    }

    let updated;
    if (op === 'agregar') {
        if (current.includes(targetId)) {
            return interaction.editReply({
                embeds: [EmbedUtils.createWarningEmbed('Ya existe', 'Ese objetivo ya está en la lista.')],
            });
        }
        updated = [...current, targetId];
    } else {
        updated = current.filter((v) => v !== targetId);
    }

    await automodService.updateSettings(interaction.guildId, { [field]: JSON.stringify(updated) });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Exenciones actualizadas',
                `Operación **${op}** aplicada a <${tipo === 'roles' ? '@&' : '#'}${targetId}>.`,
            ),
        ],
    });
}

async function _logs(interaction) {
    const canal = interaction.options.getChannel('canal');
    await automodService.updateSettings(interaction.guildId, { logChannelId: canal?.id ?? null });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Canal de logs',
                canal ? `Las violaciones se registrarán en ${canal}.` : 'Registro de logs desactivado.',
            ),
        ],
    });
}

async function _strikes(interaction) {
    const usuario = interaction.options.getUser('usuario');
    const { strikes, total } = await automodService.getStrikes(interaction.guildId, {
        userId: usuario?.id ?? null,
        limit: 15,
    });

    if (total === 0) {
        return interaction.editReply({
            embeds: [EmbedUtils.createSuccessEmbed('Sin strikes', 'No hay strikes registrados.')],
        });
    }

    const lines = strikes.map(
        (s) =>
            `\`${s.createdAt.toISOString().slice(0, 16).replace('T', ' ')}\` <@${s.userId}> — **${s.module}** → ${s.action}`,
    );

    const embed = EmbedUtils.createInfoEmbed(
        '📋 Strikes de AutoMod',
        `Total: **${total}**${usuario ? ` de <@${usuario.id}>` : ''} (mostrando ${strikes.length})`,
    ).addFields({ name: 'Recientes', value: lines.join('\n').slice(0, 1024) });

    await interaction.editReply({ embeds: [embed] });
}

async function _strikesLimpiar(interaction) {
    const usuario = interaction.options.getUser('usuario');
    const { count } = await automodService.clearStrikes(interaction.guildId, usuario.id);
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed('Strikes limpiados', `Se borraron **${count}** strikes de <@${usuario.id}>.`),
        ],
    });
    Logger.info(`[automod] Strikes limpiados de ${usuario.tag} en ${interaction.guild.name}`);
}

async function _warns(interaction) {
    const warnLimit = interaction.options.getInteger('warn_limit');
    const autoAction = interaction.options.getString('auto_accion');
    const autoDuration = interaction.options.getInteger('duracion_timeout');

    if (warnLimit === null && autoAction === null && autoDuration === null) {
        const config = await ModerationService.getConfig(interaction.guildId);
        return interaction.editReply({
            embeds: [
                EmbedUtils.createInfoEmbed(
                    '⚠️ Auto-acción por warns',
                    `Límite: **${config.warnLimit}** warns → **${config.autoAction}**${
                        config.autoDuration ? ` (${config.autoDuration}s)` : ''
                    }`,
                ),
            ],
        });
    }

    if (autoDuration !== null && autoAction && autoAction !== 'TIMEOUT') {
        return interaction.editReply({
            embeds: [
                EmbedUtils.createErrorEmbed(
                    'Configuración inválida',
                    'La duración solo aplica con la acción **TIMEOUT**.',
                ),
            ],
        });
    }

    const data: { warnLimit?: number; autoAction?: string; autoDuration?: number } = {};
    if (warnLimit !== null) data.warnLimit = warnLimit;
    if (autoAction !== null) data.autoAction = autoAction;
    if (autoDuration !== null) data.autoDuration = autoDuration;
    await ModerationService.updateConfig(interaction.guildId, data);

    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Warns actualizados',
                'La configuración de auto-acción por warns fue guardada.',
            ),
        ],
    });
    Logger.command(interaction.user.tag, 'automod warns', interaction.guild.name);
}
