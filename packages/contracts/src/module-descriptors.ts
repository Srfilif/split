/**
 * Descriptores de los 9 módulos para el frontend (id, nombre, campos).
 * Fuente única servida por GET /api/modules; el test la compara con el
 * publicSchema capturado del dashboard legacy (corpus de regresión).
 */
import { publicSchemaSchema } from './modules.js';

const WELCOME_BASE = [
    { key: 'enabled', label: 'Activado', type: 'toggle' },
    { key: 'channelId', label: 'Canal', type: 'channel', help: 'Dónde se publica el mensaje' },
    {
        key: 'message',
        label: 'Mensaje',
        type: 'textarea',
        maxLength: 2000,
        help: 'Acepta placeholders: {user} {username} {guild} {memberCount}…',
    },
    { key: 'embedEnabled', label: 'Usar embed', type: 'toggle' },
    { key: 'embedColor', label: 'Color del embed', type: 'color' },
    { key: 'embedTitle', label: 'Título del embed', type: 'text', maxLength: 256, required: false },
    { key: 'embedImageUrl', label: 'Imagen del embed (URL)', type: 'text', maxLength: 500, required: false },
    { key: 'embedThumbnailUrl', label: 'Miniatura (URL)', type: 'text', maxLength: 500, required: false },
    { key: 'embedFooter', label: 'Pie del embed', type: 'text', maxLength: 256, required: false },
] as const;

const WELCOME_EXTRAS = [
    { key: 'dmEnabled', label: 'DM de bienvenida', type: 'toggle' },
    { key: 'dmMessage', label: 'Mensaje del DM', type: 'textarea', maxLength: 2000, required: false },
    { key: 'autoRoleId', label: 'Autorol', type: 'role', help: 'Rol otorgado al entrar' },
] as const;

function grouped<T extends { key: string }>(prefix: string, fields: readonly T[]): Array<T & { group: string }> {
    return fields.map((field) => ({ ...field, group: prefix }));
}

const LOGGER_EVENTS = [
    { value: 'MESSAGE_DELETE', label: '🗑️ Mensaje Eliminado' },
    { value: 'MESSAGE_EDIT', label: '✏️ Mensaje Editado' },
    { value: 'MESSAGE_BULK_DELETE', label: '🗃️ Borrado Masivo' },
    { value: 'MEMBER_JOIN', label: '👤 Miembro Entró' },
    { value: 'MEMBER_LEAVE', label: '👋 Miembro Salió' },
    { value: 'MEMBER_BAN', label: '🔨 Miembro Baneado' },
    { value: 'MEMBER_UNBAN', label: '✅ Ban Revocado' },
    { value: 'MEMBER_KICK', label: '🥾 Miembro Expulsado' },
    { value: 'MEMBER_TIMEOUT', label: '⏱️ Miembro Silenciado' },
    { value: 'MEMBER_ROLE_UPDATE', label: '🏷️ Roles Actualizados' },
    { value: 'MEMBER_NICKNAME_UPDATE', label: '📝 Apodo Cambiado' },
    { value: 'ROLE_CREATE', label: '🛡️ Rol Creado' },
    { value: 'ROLE_DELETE', label: '🗑️ Rol Eliminado' },
    { value: 'ROLE_UPDATE', label: '✏️ Rol Editado' },
    { value: 'CHANNEL_CREATE', label: '📢 Canal Creado' },
    { value: 'CHANNEL_DELETE', label: '📉 Canal Eliminado' },
    { value: 'CHANNEL_UPDATE', label: '🔧 Canal Editado' },
    { value: 'VOICE_JOIN', label: '🔊 Entró a Voz' },
    { value: 'VOICE_LEAVE', label: '🔇 Salió de Voz' },
    { value: 'VOICE_MOVE', label: '🔀 Movido de Canal' },
    { value: 'GUILD_UPDATE', label: '🏠 Servidor Actualizado' },
    { value: 'EMOJI_CREATE', label: '😀 Emoji Creado' },
    { value: 'EMOJI_DELETE', label: '🗑️ Emoji Eliminado' },
    { value: 'INVITE_CREATE', label: '🔗 Invitación Creada' },
    { value: 'INVITE_DELETE', label: '❌ Invitación Eliminada' },
    { value: 'AUTOMOD_ACTION', label: '🤖 AutoMod Acción' },
] as const;

const RAW_MODULE_DESCRIPTORS = [
    {
        id: 'welcome',
        name: 'Bienvenidas',
        description: 'Mensaje, embed, DM y autorol al entrar',
        fields: grouped('welcome', [...WELCOME_BASE, ...WELCOME_EXTRAS]),
    },
    {
        id: 'goodbye',
        name: 'Despedidas',
        description: 'Mensaje al salir un miembro',
        fields: grouped('goodbye', WELCOME_BASE),
    },
    {
        id: 'automod',
        name: 'AutoMod',
        description: 'Filtros automáticos y acciones',
        fields: [
            { key: 'enabled', label: 'Activado', type: 'toggle' },
            { key: 'antiInvite', label: 'Anti-invites de Discord', type: 'toggle' },
            { key: 'antiLinks', label: 'Anti-links', type: 'toggle' },
            { key: 'antiWords', label: 'Filtro de palabras', type: 'toggle' },
            { key: 'antiSpam', label: 'Anti-spam', type: 'toggle' },
            { key: 'antiMention', label: 'Anti-menciones masivas', type: 'toggle' },
            { key: 'antiMassEmoji', label: 'Anti-masa de emojis', type: 'toggle' },
            { key: 'bannedWords', label: 'Palabras prohibidas', type: 'string-list', help: 'Una por línea' },
            {
                key: 'whitelistInvites',
                label: 'IDs de servidores con invites permitidas',
                type: 'string-list',
                help: 'Una ID por línea',
            },
            {
                key: 'whitelistLinks',
                label: 'Dominios permitidos',
                type: 'string-list',
                help: 'Uno por línea, ej. youtube.com',
            },
            { key: 'spamMessages', label: 'Spam: mensajes', type: 'number', min: 2, max: 20 },
            { key: 'spamWindowSec', label: 'Spam: ventana (segundos)', type: 'number', min: 2, max: 60 },
            { key: 'maxMentions', label: 'Máx. menciones por mensaje', type: 'number', min: 1, max: 20 },
            { key: 'maxEmojis', label: 'Máx. emojis por mensaje', type: 'number', min: 1, max: 50 },
            { key: 'action', label: 'Acción', type: 'select', options: ['DELETE', 'TIMEOUT', 'KICK', 'BAN'] },
            { key: 'timeoutSeconds', label: 'Duración del timeout (segundos)', type: 'number', min: 60, max: 2419200 },
            { key: 'logChannelId', label: 'Canal de logs', type: 'channel' },
            { key: 'exemptRoles', label: 'Roles exentos', type: 'roles-multi' },
            { key: 'exemptChannels', label: 'Canales exentos', type: 'channels-multi' },
        ],
    },
    {
        id: 'levels',
        name: 'Niveles',
        description: 'XP por mensajes y recompensas por nivel',
        fields: [
            { key: 'enabled', label: 'Activado', type: 'toggle' },
            { key: 'xpPerMessage', label: 'XP por mensaje', type: 'number', min: 1, max: 100 },
            { key: 'cooldownSeconds', label: 'Cooldown (segundos)', type: 'number', min: 5, max: 3600 },
            { key: 'announceChannelId', label: 'Canal de anuncios', type: 'channel', help: 'Vacío = canal actual' },
            { key: 'noXpRoles', label: 'Roles sin XP', type: 'roles-multi' },
            { key: 'noXpChannels', label: 'Canales sin XP', type: 'channels-multi' },
            { key: 'rewards', label: 'Recompensas por nivel', type: 'custom', custom: 'levelRewards' },
        ],
    },
    {
        id: 'economy',
        name: 'Economía',
        description: 'Moneda, daily, trabajo y tienda',
        fields: [
            { key: 'enabled', label: 'Activado', type: 'toggle' },
            { key: 'currencyEmoji', label: 'Emoji de la moneda', type: 'text', maxLength: 10 },
            { key: 'currencyName', label: 'Nombre de la moneda', type: 'text', maxLength: 24 },
            { key: 'startBalance', label: 'Saldo inicial', type: 'number', min: 0, max: 1000000 },
            { key: 'dailyBase', label: 'Daily: base', type: 'number', min: 0, max: 100000 },
            { key: 'dailyStreakBonus', label: 'Daily: bonus por racha', type: 'number', min: 0, max: 10000 },
            { key: 'dailyMaxBonus', label: 'Daily: tope de bonus', type: 'number', min: 0, max: 100000 },
            { key: 'workMin', label: 'Trabajo: pago mínimo', type: 'number', min: 0, max: 100000 },
            { key: 'workMax', label: 'Trabajo: pago máximo', type: 'number', min: 0, max: 100000 },
            { key: 'workCooldown', label: 'Trabajo: cooldown (segundos)', type: 'number', min: 60, max: 86400 },
            { key: 'items', label: 'Tienda', type: 'custom', custom: 'shopItems' },
        ],
    },
    {
        id: 'tickets',
        name: 'Tickets',
        description: 'Panel de soporte y transcripts',
        fields: [
            { key: 'enabled', label: 'Activado', type: 'toggle' },
            { key: 'panelChannelId', label: 'Canal del panel', type: 'channel' },
            { key: 'categoryId', label: 'Categoría de tickets', type: 'category' },
            { key: 'transcriptChannelId', label: 'Canal de transcripts', type: 'channel' },
            { key: 'supportRoleId', label: 'Rol de soporte', type: 'role' },
            { key: 'panelTitle', label: 'Título del panel', type: 'text', maxLength: 100 },
            { key: 'panelDescription', label: 'Descripción del panel', type: 'textarea', maxLength: 1000 },
            { key: 'buttonText', label: 'Texto del botón', type: 'text', maxLength: 50 },
        ],
    },
    {
        id: 'suggestions',
        name: 'Sugerencias',
        description: 'Canal de propuestas y votación',
        fields: [
            { key: 'enabled', label: 'Activado', type: 'toggle' },
            { key: 'channelId', label: 'Canal de sugerencias', type: 'channel' },
            { key: 'logChannelId', label: 'Canal de registro', type: 'channel' },
            { key: 'staffRoleId', label: 'Rol de staff', type: 'role', help: 'Vacío = permiso Gestionar servidor' },
            {
                key: 'autoApprove',
                label: 'Aprobación automática',
                type: 'toggle',
                help: 'Publica sin revisión del staff',
            },
        ],
    },
    {
        id: 'logger',
        name: 'Logger',
        description: 'Registro de eventos del servidor',
        fields: [
            { key: 'enabled', label: 'Activado', type: 'toggle' },
            { key: 'ignoreBots', label: 'Ignorar bots', type: 'toggle' },
            { key: 'ignoredChannels', label: 'Canales ignorados', type: 'channels-multi' },
            { key: 'ignoredRoles', label: 'Roles ignorados', type: 'roles-multi' },
            { key: 'configs', label: 'Eventos', type: 'custom', custom: 'loggerConfigs', events: [...LOGGER_EVENTS] },
        ],
    },
    {
        id: 'moderation',
        name: 'Moderación',
        description: 'Warns y auto-sanción',
        fields: [
            { key: 'warnLimit', label: 'Warns antes de la auto-sanción', type: 'number', min: 1, max: 20 },
            { key: 'autoAction', label: 'Auto-sanción', type: 'select', options: ['TIMEOUT', 'KICK', 'BAN'] },
            {
                key: 'autoDuration',
                label: 'Duración del timeout (segundos)',
                type: 'number',
                min: 60,
                max: 2419200,
                help: 'Solo si la auto-sanción es TIMEOUT',
            },
        ],
    },
] as const;

export const MODULE_DESCRIPTORS = publicSchemaSchema.parse(RAW_MODULE_DESCRIPTORS);

export type ModuleDescriptors = typeof MODULE_DESCRIPTORS;
