/**
 * dashboard/modules.js
 * Registro de módulos configurables: esquema de campos (para el frontend),
 * lectura y escritura validada contra los repositorios del bot.
 *
 * Cada módulo: { id, name, description, fields, read(guildId), write(guildId, input) }
 * Los validadores son puros y se exportan para tests.
 */

const welcomeRepo = require('../repositories/welcomeRepository');
const ticketRepo = require('../repositories/ticketRepository');
const suggestionRepo = require('../repositories/suggestionRepository');
const loggerRepo = require('../repositories/loggerRepository');
const economyRepo = require('../repositories/economyRepository');
const automodService = require('../services/automodService');
const levelService = require('../services/levelService');
const moderationService = require('../services/ModerationService');
const { LOG_EVENTS, VALID_EVENTS } = require('../constants/logEvents');

// ─────────────────────────────────────────
// Validación (pura)
// ─────────────────────────────────────────

class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
        this.status = 400;
    }
}

function vBool(v, field) {
    if (typeof v === 'boolean') return v;
    if (v === 'true') return true;
    if (v === 'false') return false;
    throw new ValidationError(`"${field}" debe ser verdadero o falso`);
}

function vInt(v, field, { min = null, max = null } = {}) {
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isInteger(n)) throw new ValidationError(`"${field}" debe ser un número entero`);
    if (min !== null && n < min) throw new ValidationError(`"${field}" debe ser ≥ ${min}`);
    if (max !== null && n > max) throw new ValidationError(`"${field}" debe ser ≤ ${max}`);
    return n;
}

function vStr(v, field, { max = 2000, allowEmpty = false } = {}) {
    if (v === null || v === undefined || v === '') {
        if (allowEmpty) return null;
        throw new ValidationError(`"${field}" es obligatorio`);
    }
    if (typeof v !== 'string') throw new ValidationError(`"${field}" debe ser texto`);
    const s = v.trim();
    if (!allowEmpty && s === '') throw new ValidationError(`"${field}" es obligatorio`);
    if (s.length > max) throw new ValidationError(`"${field}" supera los ${max} caracteres`);
    return s === '' ? null : s;
}

function vOptStr(v, field, opts = {}) {
    return vStr(v, field, { ...opts, allowEmpty: true });
}

const SNOWFLAKE_RE = /^\d{5,25}$/;

function vId(v, field) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v !== 'string' || !SNOWFLAKE_RE.test(v)) {
        throw new ValidationError(`"${field}" no es un ID de Discord válido`);
    }
    return v;
}

function vIdList(v, field) {
    if (v === null || v === undefined) return [];
    const arr = Array.isArray(v) ? v : String(v).split(/[,\s]+/);
    const out = [];
    for (const item of arr) {
        const id = String(item).trim();
        if (id === '') continue;
        if (!SNOWFLAKE_RE.test(id)) throw new ValidationError(`"${field}" contiene un ID inválido: ${id}`);
        if (!out.includes(id)) out.push(id);
    }
    return out;
}

function vStrList(v, field, { maxItem = 100, maxItems = 200 } = {}) {
    if (v === null || v === undefined) return [];
    const arr = Array.isArray(v) ? v : String(v).split(/[\n,]+/);
    const out = [];
    for (const item of arr) {
        const s = String(item).trim();
        if (s === '') continue;
        if (s.length > maxItem) throw new ValidationError(`"${field}": "${s.slice(0, 30)}…" supera los ${maxItem} caracteres`);
        if (!out.includes(s)) out.push(s);
        if (out.length > maxItems) throw new ValidationError(`"${field}" admite como máximo ${maxItems} elementos`);
    }
    return out;
}

const COLOR_RE = /^#([0-9A-F]{3}){1,2}$/i;

function vColor(v, field, fallback = '#5865F2') {
    if (v === null || v === undefined || v === '') return fallback;
    if (typeof v !== 'string' || !COLOR_RE.test(v.trim())) {
        throw new ValidationError(`"${field}" debe ser un color hexadecimal (#RRGGBB)`);
    }
    return v.trim();
}

function vOneOf(v, field, list) {
    if (!list.includes(v)) throw new ValidationError(`"${field}" debe ser uno de: ${list.join(', ')}`);
    return v;
}

function vUrl(v, field) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v !== 'string' || !/^https?:\/\/.+/i.test(v.trim())) {
        throw new ValidationError(`"${field}" debe ser una URL http(s) válida`);
    }
    return v.trim().slice(0, 500);
}

function parseJsonArray(str) {
    try {
        const arr = JSON.parse(str ?? '[]');
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

/** Solo valida las claves presentes en el input (PUT parcial). */
function pickValidated(input, validators) {
    const data = {};
    for (const [key, fn] of Object.entries(validators)) {
        if (input[key] !== undefined) data[key] = fn(input[key]);
    }
    return data;
}

// ─────────────────────────────────────────
// Campos compartidos
// ─────────────────────────────────────────

const WELCOME_FIELDS = (prefix, withExtras) => {
    const fields = [
        { key: 'enabled', label: 'Activado', type: 'toggle' },
        { key: 'channelId', label: 'Canal', type: 'channel', help: 'Dónde se publica el mensaje' },
        { key: 'message', label: 'Mensaje', type: 'textarea', maxLength: 2000, help: 'Acepta placeholders: {user} {username} {guild} {memberCount}…' },
        { key: 'embedEnabled', label: 'Usar embed', type: 'toggle' },
        { key: 'embedColor', label: 'Color del embed', type: 'color' },
        { key: 'embedTitle', label: 'Título del embed', type: 'text', maxLength: 256, required: false },
        { key: 'embedImageUrl', label: 'Imagen del embed (URL)', type: 'text', maxLength: 500, required: false },
        { key: 'embedThumbnailUrl', label: 'Miniatura (URL)', type: 'text', maxLength: 500, required: false },
        { key: 'embedFooter', label: 'Pie del embed', type: 'text', maxLength: 256, required: false },
    ];
    if (withExtras) {
        fields.push(
            { key: 'dmEnabled', label: 'DM de bienvenida', type: 'toggle' },
            { key: 'dmMessage', label: 'Mensaje del DM', type: 'textarea', maxLength: 2000, required: false },
            { key: 'autoRoleId', label: 'Autorol', type: 'role', help: 'Rol otorgado al entrar' },
        );
    }
    return fields.map(f => ({ ...f, group: prefix }));
};

// ─────────────────────────────────────────
// Módulos
// ─────────────────────────────────────────

const welcomeValidators = {
    enabled: v => vBool(v, 'enabled'),
    channelId: v => vId(v, 'channelId'),
    message: v => vOptStr(v, 'message', { max: 2000 }),
    embedEnabled: v => vBool(v, 'embedEnabled'),
    embedColor: v => vColor(v, 'embedColor'),
    embedTitle: v => vOptStr(v, 'embedTitle', { max: 256 }),
    embedImageUrl: v => vUrl(v, 'embedImageUrl'),
    embedThumbnailUrl: v => vUrl(v, 'embedThumbnailUrl'),
    embedFooter: v => vOptStr(v, 'embedFooter', { max: 256 }),
    dmEnabled: v => vBool(v, 'dmEnabled'),
    dmMessage: v => vOptStr(v, 'dmMessage', { max: 2000 }),
    autoRoleId: v => vId(v, 'autoRoleId'),
};

const leaveValidators = { ...welcomeValidators };
delete leaveValidators.dmEnabled;
delete leaveValidators.dmMessage;
delete leaveValidators.autoRoleId;

const MODULES = [
    {
        id: 'welcome',
        name: 'Bienvenidas',
        description: 'Mensaje, embed, DM y autorol al entrar',
        fields: WELCOME_FIELDS('welcome', true),
        async read(guildId) {
            const s = await welcomeRepo.get(guildId);
            return {
                enabled: s?.enabled ?? false,
                channelId: s?.channelId ?? null,
                message: s?.message ?? null,
                embedEnabled: s?.embedEnabled ?? false,
                embedColor: s?.embedColor ?? '#5865F2',
                embedTitle: s?.embedTitle ?? null,
                embedImageUrl: s?.embedImageUrl ?? null,
                embedThumbnailUrl: s?.embedThumbnailUrl ?? null,
                embedFooter: s?.embedFooter ?? null,
                dmEnabled: s?.dmEnabled ?? false,
                dmMessage: s?.dmMessage ?? null,
                autoRoleId: s?.autoRoleId ?? null,
            };
        },
        async write(guildId, input) {
            await welcomeRepo.updateWelcome(guildId, pickValidated(input, welcomeValidators));
            return this.read(guildId);
        },
    },
    {
        id: 'goodbye',
        name: 'Despedidas',
        description: 'Mensaje al salir un miembro',
        fields: WELCOME_FIELDS('goodbye', false),
        async read(guildId) {
            const s = await welcomeRepo.getLeave(guildId);
            return {
                enabled: s?.enabled ?? false,
                channelId: s?.channelId ?? null,
                message: s?.message ?? null,
                embedEnabled: s?.embedEnabled ?? false,
                embedColor: s?.embedColor ?? '#ED4245',
                embedTitle: s?.embedTitle ?? null,
                embedImageUrl: s?.embedImageUrl ?? null,
                embedThumbnailUrl: s?.embedThumbnailUrl ?? null,
                embedFooter: s?.embedFooter ?? null,
            };
        },
        async write(guildId, input) {
            await welcomeRepo.updateLeave(guildId, pickValidated(input, leaveValidators));
            return this.read(guildId);
        },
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
            { key: 'whitelistInvites', label: 'IDs de servidores con invites permitidas', type: 'string-list', help: 'Una ID por línea' },
            { key: 'whitelistLinks', label: 'Dominios permitidos', type: 'string-list', help: 'Uno por línea, ej. youtube.com' },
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
        async read(guildId) {
            const s = await automodService.getSettings(guildId);
            return {
                enabled: s.enabled,
                antiInvite: s.antiInvite,
                antiLinks: s.antiLinks,
                antiWords: s.antiWords,
                antiSpam: s.antiSpam,
                antiMention: s.antiMention,
                antiMassEmoji: s.antiMassEmoji,
                bannedWords: parseJsonArray(s.bannedWords),
                whitelistInvites: parseJsonArray(s.whitelistInvites),
                whitelistLinks: parseJsonArray(s.whitelistLinks),
                spamMessages: s.spamMessages,
                spamWindowSec: s.spamWindowSec,
                maxMentions: s.maxMentions,
                maxEmojis: s.maxEmojis,
                action: s.action,
                timeoutSeconds: s.timeoutSeconds,
                logChannelId: s.logChannelId ?? null,
                exemptRoles: parseJsonArray(s.exemptRoles),
                exemptChannels: parseJsonArray(s.exemptChannels),
            };
        },
        async write(guildId, input) {
            const data = pickValidated(input, {
                enabled: v => vBool(v, 'enabled'),
                antiInvite: v => vBool(v, 'antiInvite'),
                antiLinks: v => vBool(v, 'antiLinks'),
                antiWords: v => vBool(v, 'antiWords'),
                antiSpam: v => vBool(v, 'antiSpam'),
                antiMention: v => vBool(v, 'antiMention'),
                antiMassEmoji: v => vBool(v, 'antiMassEmoji'),
                bannedWords: v => JSON.stringify(vStrList(v, 'bannedWords')),
                whitelistInvites: v => JSON.stringify(vStrList(v, 'whitelistInvites')),
                whitelistLinks: v => JSON.stringify(vStrList(v, 'whitelistLinks')),
                spamMessages: v => vInt(v, 'spamMessages', { min: 2, max: 20 }),
                spamWindowSec: v => vInt(v, 'spamWindowSec', { min: 2, max: 60 }),
                maxMentions: v => vInt(v, 'maxMentions', { min: 1, max: 20 }),
                maxEmojis: v => vInt(v, 'maxEmojis', { min: 1, max: 50 }),
                action: v => vOneOf(v, 'action', ['DELETE', 'TIMEOUT', 'KICK', 'BAN']),
                timeoutSeconds: v => vInt(v, 'timeoutSeconds', { min: 60, max: 2419200 }),
                logChannelId: v => vId(v, 'logChannelId'),
                exemptRoles: v => JSON.stringify(vIdList(v, 'exemptRoles')),
                exemptChannels: v => JSON.stringify(vIdList(v, 'exemptChannels')),
            });
            await automodService.updateSettings(guildId, data);
            return this.read(guildId);
        },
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
        async read(guildId) {
            const s = await levelService.getSettings(guildId);
            const rewards = await levelService.listRewards(guildId);
            return {
                enabled: s.enabled,
                xpPerMessage: s.xpPerMessage,
                cooldownSeconds: s.cooldownSeconds,
                announceChannelId: s.announceChannelId ?? null,
                noXpRoles: Array.isArray(s.noXpRoles) ? s.noXpRoles : [],
                noXpChannels: Array.isArray(s.noXpChannels) ? s.noXpChannels : [],
                rewards: rewards.map(r => ({ level: r.level, roleId: r.roleId })),
            };
        },
        async write(guildId, input) {
            const data = pickValidated(input, {
                enabled: v => vBool(v, 'enabled'),
                xpPerMessage: v => vInt(v, 'xpPerMessage', { min: 1, max: 100 }),
                cooldownSeconds: v => vInt(v, 'cooldownSeconds', { min: 5, max: 3600 }),
                announceChannelId: v => vId(v, 'announceChannelId'),
                noXpRoles: v => vIdList(v, 'noXpRoles'),
                noXpChannels: v => vIdList(v, 'noXpChannels'),
            });
            if (Object.keys(data).length > 0) await levelService.updateSettings(guildId, data);
            if (input.rewards !== undefined) {
                if (!Array.isArray(input.rewards)) throw new ValidationError('"rewards" debe ser una lista');
                const wanted = new Map();
                for (const r of input.rewards) {
                    const level = vInt(r?.level, 'rewards[].level', { min: 1, max: 200 });
                    const roleId = vId(r?.roleId, 'rewards[].roleId');
                    if (!roleId) throw new ValidationError('"rewards[].roleId" es obligatorio');
                    wanted.set(level, roleId);
                }
                const current = await levelService.listRewards(guildId);
                for (const r of current) {
                    if (!wanted.has(r.level)) await levelService.removeReward(guildId, r.level);
                }
                for (const [level, roleId] of wanted) {
                    await levelService.addReward(guildId, level, roleId);
                }
            }
            return this.read(guildId);
        },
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
        async read(guildId) {
            const s = await economyRepo.getSettings(guildId);
            const items = await economyRepo.getItems(guildId, false);
            return {
                enabled: s.enabled,
                currencyEmoji: s.currencyEmoji,
                currencyName: s.currencyName,
                startBalance: s.startBalance,
                dailyBase: s.dailyBase,
                dailyStreakBonus: s.dailyStreakBonus,
                dailyMaxBonus: s.dailyMaxBonus,
                workMin: s.workMin,
                workMax: s.workMax,
                workCooldown: s.workCooldown,
                items: items.map(i => ({
                    id: i.id, name: i.name, description: i.description, price: i.price,
                    roleId: i.roleId, stock: i.stock, available: i.available, purchases: i.purchases,
                })),
            };
        },
        async write(guildId, input) {
            const data = pickValidated(input, {
                enabled: v => vBool(v, 'enabled'),
                currencyEmoji: v => vStr(v, 'currencyEmoji', { max: 10 }),
                currencyName: v => vStr(v, 'currencyName', { max: 24 }),
                startBalance: v => vInt(v, 'startBalance', { min: 0, max: 1000000 }),
                dailyBase: v => vInt(v, 'dailyBase', { min: 0, max: 100000 }),
                dailyStreakBonus: v => vInt(v, 'dailyStreakBonus', { min: 0, max: 10000 }),
                dailyMaxBonus: v => vInt(v, 'dailyMaxBonus', { min: 0, max: 100000 }),
                workMin: v => vInt(v, 'workMin', { min: 0, max: 100000 }),
                workMax: v => vInt(v, 'workMax', { min: 0, max: 100000 }),
                workCooldown: v => vInt(v, 'workCooldown', { min: 60, max: 86400 }),
            });
            if (data.workMin !== undefined || data.workMax !== undefined) {
                const current = await economyRepo.getSettings(guildId);
                const lo = data.workMin ?? current.workMin;
                const hi = data.workMax ?? current.workMax;
                if (lo > hi) throw new ValidationError('El pago mínimo no puede superar al máximo');
            }
            if (Object.keys(data).length > 0) await economyRepo.updateSettings(guildId, data);
            if (input.items !== undefined) {
                if (!Array.isArray(input.items)) throw new ValidationError('"items" debe ser una lista');
                if (input.items.length > 50) throw new ValidationError('La tienda admite como máximo 50 items');
                const settings = await economyRepo.getSettings(guildId);
                const current = await economyRepo.getItems(guildId, false);
                const seenIds = new Set();
                for (const item of input.items) {
                    const clean = {
                        name: vStr(item?.name, 'items[].name', { max: 100 }),
                        description: vOptStr(item?.description, 'items[].description', { max: 500 }),
                        price: vInt(item?.price, 'items[].price', { min: 1, max: 10000000 }),
                        roleId: vId(item?.roleId, 'items[].roleId'),
                        stock: item?.stock === null || item?.stock === undefined || item?.stock === ''
                            ? null : vInt(item.stock, 'items[].stock', { min: 0, max: 1000000 }),
                        available: item?.available === undefined ? true : vBool(item.available, 'items[].available'),
                    };
                    if (item?.id !== undefined && item?.id !== null) {
                        const id = vInt(item.id, 'items[].id', { min: 1 });
                        const exists = current.find(c => c.id === id);
                        if (!exists) throw new ValidationError(`El item #${id} no existe en este servidor`);
                        seenIds.add(id);
                        await economyRepo.updateItem(guildId, id, clean);
                    } else {
                        const created = await economyRepo.createItem({ guildId, settingsId: settings.id, ...clean });
                        seenIds.add(created.id);
                    }
                }
                for (const c of current) {
                    if (!seenIds.has(c.id)) await economyRepo.deleteItem(guildId, c.id);
                }
            }
            return this.read(guildId);
        },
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
        async read(guildId) {
            const s = await ticketRepo.getOrCreateSettings(guildId);
            const open = await ticketRepo.countOpen(guildId);
            return {
                enabled: s.enabled,
                panelChannelId: s.panelChannelId ?? null,
                categoryId: s.categoryId ?? null,
                transcriptChannelId: s.transcriptChannelId ?? null,
                supportRoleId: s.supportRoleId ?? null,
                panelTitle: s.panelTitle,
                panelDescription: s.panelDescription,
                buttonText: s.buttonText,
                openTickets: open,
            };
        },
        async write(guildId, input) {
            const data = pickValidated(input, {
                enabled: v => vBool(v, 'enabled'),
                panelChannelId: v => vId(v, 'panelChannelId'),
                categoryId: v => vId(v, 'categoryId'),
                transcriptChannelId: v => vId(v, 'transcriptChannelId'),
                supportRoleId: v => vId(v, 'supportRoleId'),
                panelTitle: v => vStr(v, 'panelTitle', { max: 100 }),
                panelDescription: v => vStr(v, 'panelDescription', { max: 1000 }),
                buttonText: v => vStr(v, 'buttonText', { max: 50 }),
            });
            await ticketRepo.updateSettings(guildId, data);
            return this.read(guildId);
        },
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
            { key: 'autoApprove', label: 'Aprobación automática', type: 'toggle', help: 'Publica sin revisión del staff' },
        ],
        async read(guildId) {
            const s = await suggestionRepo.getOrCreateSettings(guildId);
            const counts = await suggestionRepo.countByStatus(guildId);
            return {
                enabled: s.enabled,
                channelId: s.channelId ?? null,
                logChannelId: s.logChannelId ?? null,
                staffRoleId: s.staffRoleId ?? null,
                autoApprove: s.autoApprove,
                counts,
            };
        },
        async write(guildId, input) {
            const data = pickValidated(input, {
                enabled: v => vBool(v, 'enabled'),
                channelId: v => vId(v, 'channelId'),
                logChannelId: v => vId(v, 'logChannelId'),
                staffRoleId: v => vId(v, 'staffRoleId'),
                autoApprove: v => vBool(v, 'autoApprove'),
            });
            await suggestionRepo.updateSettings(guildId, data);
            return this.read(guildId);
        },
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
            { key: 'configs', label: 'Eventos', type: 'custom', custom: 'loggerConfigs', events: LOG_EVENTS.map(e => ({ value: e.value, label: e.name })) },
        ],
        async read(guildId) {
            const s = await loggerRepo.getSettings(guildId);
            return {
                enabled: s?.enabled ?? false,
                ignoreBots: s?.ignoreBots ?? true,
                ignoredChannels: Array.isArray(s?.ignoredChannels) ? s.ignoredChannels : [],
                ignoredRoles: Array.isArray(s?.ignoredRoles) ? s.ignoredRoles : [],
                configs: (s?.configs ?? []).map(c => ({ event: c.event, channelId: c.channelId, enabled: c.enabled })),
            };
        },
        async write(guildId, input) {
            if (input.enabled !== undefined) {
                await loggerRepo.toggleGlobal(guildId, vBool(input.enabled, 'enabled'));
            }
            const globals = pickValidated(input, {
                ignoreBots: v => vBool(v, 'ignoreBots'),
                ignoredChannels: v => vIdList(v, 'ignoredChannels'),
                ignoredRoles: v => vIdList(v, 'ignoredRoles'),
            });
            if (Object.keys(globals).length > 0) await loggerRepo.updateGlobalOptions(guildId, globals);
            if (input.configs !== undefined) {
                if (!Array.isArray(input.configs)) throw new ValidationError('"configs" debe ser una lista');
                const wanted = new Map();
                for (const c of input.configs) {
                    const event = vOneOf(c?.event, 'configs[].event', VALID_EVENTS);
                    const channelId = vId(c?.channelId, 'configs[].channelId');
                    if (!channelId) throw new ValidationError(`El evento ${event} necesita un canal`);
                    wanted.set(event, {
                        channelId,
                        enabled: c?.enabled === undefined ? true : vBool(c.enabled, 'configs[].enabled'),
                    });
                }
                const current = await loggerRepo.getAllConfigs(guildId);
                for (const c of current) {
                    if (!wanted.has(c.event)) await loggerRepo.deleteConfig(guildId, c.event);
                }
                for (const [event, data] of wanted) {
                    await loggerRepo.upsertConfig(guildId, event, data);
                }
            }
            return this.read(guildId);
        },
    },
    {
        id: 'moderation',
        name: 'Moderación',
        description: 'Warns y auto-sanción',
        fields: [
            { key: 'warnLimit', label: 'Warns antes de la auto-sanción', type: 'number', min: 1, max: 20 },
            { key: 'autoAction', label: 'Auto-sanción', type: 'select', options: ['TIMEOUT', 'KICK', 'BAN'] },
            { key: 'autoDuration', label: 'Duración del timeout (segundos)', type: 'number', min: 60, max: 2419200, help: 'Solo si la auto-sanción es TIMEOUT' },
        ],
        async read(guildId) {
            const c = await moderationService.getConfig(guildId);
            return { warnLimit: c.warnLimit, autoAction: c.autoAction, autoDuration: c.autoDuration ?? 600 };
        },
        async write(guildId, input) {
            const data = pickValidated(input, {
                warnLimit: v => vInt(v, 'warnLimit', { min: 1, max: 20 }),
                autoAction: v => vOneOf(v, 'autoAction', ['TIMEOUT', 'KICK', 'BAN']),
                autoDuration: v => vInt(v, 'autoDuration', { min: 60, max: 2419200 }),
            });
            await moderationService.updateConfig(guildId, data);
            return this.read(guildId);
        },
    },
];

const MODULE_MAP = new Map(MODULES.map(m => [m.id, m]));

function getModule(id) {
    return MODULE_MAP.get(id) ?? null;
}

/** Esquema público (sin funciones) para el frontend. */
function publicSchema() {
    return MODULES.map(m => ({ id: m.id, name: m.name, description: m.description, fields: m.fields }));
}

module.exports = {
    MODULES,
    getModule,
    publicSchema,
    ValidationError,
    validators: { vBool, vInt, vStr, vOptStr, vId, vIdList, vStrList, vColor, vOneOf, vUrl, parseJsonArray },
};
