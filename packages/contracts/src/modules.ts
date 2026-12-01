/**
 * Esquemas de los 9 módulos configurables del dashboard.
 *
 * Convenciones (paridad con apps/bot/src/dashboard/modules.js):
 * - *WriteSchema: PUT parcial; solo se validan las claves presentes, como
 *   pickValidated. Las claves desconocidas se ignoran (strip, no strict).
 * - *ReadSchema: forma completa que devuelve read(); valida FORMA, no formato
 *   de IDs: las lecturas nunca deben romper por datos legacy existentes.
 * - Las listas se transportan como arrays; serializarlas a JSON para la BD
 *   es responsabilidad de infraestructura, no del contrato.
 */

import { z } from 'zod';
import { messageTemplateSchema, parseTemplate } from './message-template.js';
import { rankCardSchema } from './rank-card.js';
import {
    hexColor,
    lenientBoolean,
    lenientInt,
    nullableHttpUrl,
    nullableSnowflake,
    optionalText,
    requiredText,
    snowflakeList,
    snowflakeSchema,
    textList,
} from './primitives.js';

export const MODULE_IDS = [
    'welcome',
    'goodbye',
    'automod',
    'levels',
    'economy',
    'tickets',
    'suggestions',
    'logger',
    'moderation',
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

export const moduleIdSchema = z.enum(MODULE_IDS);

export function isModuleId(id: string): id is ModuleId {
    return (MODULE_IDS as readonly string[]).includes(id);
}

/**
 * Eventos del logger. Fuente única a futuro; hasta que el bot adopte este
 * paquete, el test de fixtures vigila que no diverja de logEvents.js.
 */
export const LOG_EVENT_VALUES = [
    'MESSAGE_DELETE',
    'MESSAGE_EDIT',
    'MESSAGE_BULK_DELETE',
    'MEMBER_JOIN',
    'MEMBER_LEAVE',
    'MEMBER_BAN',
    'MEMBER_UNBAN',
    'MEMBER_KICK',
    'MEMBER_TIMEOUT',
    'MEMBER_ROLE_UPDATE',
    'MEMBER_NICKNAME_UPDATE',
    'ROLE_CREATE',
    'ROLE_DELETE',
    'ROLE_UPDATE',
    'CHANNEL_CREATE',
    'CHANNEL_DELETE',
    'CHANNEL_UPDATE',
    'VOICE_JOIN',
    'VOICE_LEAVE',
    'VOICE_MOVE',
    'GUILD_UPDATE',
    'EMOJI_CREATE',
    'EMOJI_DELETE',
    'INVITE_CREATE',
    'INVITE_DELETE',
    'AUTOMOD_ACTION',
] as const;

export type LogEvent = (typeof LOG_EVENT_VALUES)[number];

export const logEventSchema = z.enum(LOG_EVENT_VALUES);

export const automodActionSchema = z.enum(['DELETE', 'TIMEOUT', 'KICK', 'BAN']);
export type AutomodAction = z.infer<typeof automodActionSchema>;

export const moderationAutoActionSchema = z.enum(['TIMEOUT', 'KICK', 'BAN']);
export type ModerationAutoAction = z.infer<typeof moderationAutoActionSchema>;

// ─────────────────────────────────────────
// Descriptor del esquema público (frontend)
// ─────────────────────────────────────────

const fieldTypeSchema = z.enum([
    'toggle',
    'channel',
    'category',
    'role',
    'roles-multi',
    'channels-multi',
    'text',
    'textarea',
    'number',
    'select',
    'color',
    'string-list',
    'custom',
]);

export const fieldDescriptorSchema = z.object({
    key: z.string(),
    label: z.string(),
    type: fieldTypeSchema,
    help: z.string().optional(),
    maxLength: z.number().optional(),
    required: z.boolean().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    options: z.array(z.string()).optional(),
    custom: z.string().optional(),
    group: z.string().optional(),
    events: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
});

export const moduleDescriptorSchema = z.object({
    id: moduleIdSchema,
    name: z.string(),
    description: z.string(),
    fields: z.array(fieldDescriptorSchema).min(1),
});

export type FieldDescriptor = z.infer<typeof fieldDescriptorSchema>;
export type ModuleDescriptor = z.infer<typeof moduleDescriptorSchema>;

export const publicSchemaSchema = z.array(moduleDescriptorSchema);

// ─────────────────────────────────────────
// welcome / goodbye
// ─────────────────────────────────────────

const welcomeBaseWrite = {
    enabled: lenientBoolean.optional(),
    channelId: nullableSnowflake.optional(),
    message: optionalText({ max: 2000 }).optional(),
    embedEnabled: lenientBoolean.optional(),
    embedColor: hexColor().optional(),
    embedTitle: optionalText({ max: 256 }).optional(),
    embedImageUrl: nullableHttpUrl.optional(),
    embedThumbnailUrl: nullableHttpUrl.optional(),
    embedFooter: optionalText({ max: 256 }).optional(),
    template: messageTemplateSchema.nullable().optional(),
};

export const welcomeWriteSchema = z.object({
    ...welcomeBaseWrite,
    dmEnabled: lenientBoolean.optional(),
    dmMessage: optionalText({ max: 2000 }).optional(),
    autoRoleId: nullableSnowflake.optional(),
});
export type WelcomeWrite = z.infer<typeof welcomeWriteSchema>;

export const goodbyeWriteSchema = z.object({ ...welcomeBaseWrite });
export type GoodbyeWrite = z.infer<typeof goodbyeWriteSchema>;

const welcomeBaseRead = {
    enabled: z.boolean(),
    channelId: z.string().nullable(),
    message: z.string().nullable(),
    embedEnabled: z.boolean(),
    embedColor: z.string(),
    embedTitle: z.string().nullable(),
    embedImageUrl: z.string().nullable(),
    embedThumbnailUrl: z.string().nullable(),
    embedFooter: z.string().nullable(),
    template: z.preprocess(parseTemplate, messageTemplateSchema.nullable()),
};

export const welcomeReadSchema = z.object({
    ...welcomeBaseRead,
    dmEnabled: z.boolean(),
    dmMessage: z.string().nullable(),
    autoRoleId: z.string().nullable(),
});
export type WelcomeRead = z.infer<typeof welcomeReadSchema>;

export const goodbyeReadSchema = z.object({ ...welcomeBaseRead });
export type GoodbyeRead = z.infer<typeof goodbyeReadSchema>;

// ─────────────────────────────────────────
// automod
// ─────────────────────────────────────────

export const automodWriteSchema = z.object({
    enabled: lenientBoolean.optional(),
    antiInvite: lenientBoolean.optional(),
    antiLinks: lenientBoolean.optional(),
    antiWords: lenientBoolean.optional(),
    antiSpam: lenientBoolean.optional(),
    antiMention: lenientBoolean.optional(),
    antiMassEmoji: lenientBoolean.optional(),
    bannedWords: textList().optional(),
    whitelistInvites: textList().optional(),
    whitelistLinks: textList().optional(),
    spamMessages: lenientInt({ min: 2, max: 20 }).optional(),
    spamWindowSec: lenientInt({ min: 2, max: 60 }).optional(),
    maxMentions: lenientInt({ min: 1, max: 20 }).optional(),
    maxEmojis: lenientInt({ min: 1, max: 50 }).optional(),
    action: automodActionSchema.optional(),
    timeoutSeconds: lenientInt({ min: 60, max: 2419200 }).optional(),
    logChannelId: nullableSnowflake.optional(),
    exemptRoles: snowflakeList.optional(),
    exemptChannels: snowflakeList.optional(),
});
export type AutomodWrite = z.infer<typeof automodWriteSchema>;

export const automodReadSchema = z.object({
    enabled: z.boolean(),
    antiInvite: z.boolean(),
    antiLinks: z.boolean(),
    antiWords: z.boolean(),
    antiSpam: z.boolean(),
    antiMention: z.boolean(),
    antiMassEmoji: z.boolean(),
    bannedWords: z.array(z.string()),
    whitelistInvites: z.array(z.string()),
    whitelistLinks: z.array(z.string()),
    spamMessages: z.number(),
    spamWindowSec: z.number(),
    maxMentions: z.number(),
    maxEmojis: z.number(),
    action: automodActionSchema,
    timeoutSeconds: z.number(),
    logChannelId: z.string().nullable(),
    exemptRoles: z.array(z.string()),
    exemptChannels: z.array(z.string()),
});
export type AutomodRead = z.infer<typeof automodReadSchema>;

// ─────────────────────────────────────────
// levels
// ─────────────────────────────────────────

export const levelRewardInputSchema = z.object({
    level: lenientInt({ min: 1, max: 200 }),
    roleId: snowflakeSchema,
});
export type LevelRewardInput = z.infer<typeof levelRewardInputSchema>;

export const levelsWriteSchema = z.object({
    enabled: lenientBoolean.optional(),
    xpPerMessage: lenientInt({ min: 1, max: 100 }).optional(),
    cooldownSeconds: lenientInt({ min: 5, max: 3600 }).optional(),
    announceChannelId: nullableSnowflake.optional(),
    noXpRoles: snowflakeList.optional(),
    noXpChannels: snowflakeList.optional(),
    rewards: z.array(levelRewardInputSchema).optional(),
    xpRate: z.number().min(0.25).max(3).optional(),
    rewardMode: z.enum(['STACK', 'REPLACE']).optional(),
    removeOnLevelDown: lenientBoolean.optional(),
    resetOnLeave: lenientBoolean.optional(),
    announceMode: z.enum(['DISABLED', 'CURRENT', 'CHANNEL', 'DM']).optional(),
    announceMessage: optionalText({ max: 2000 }).optional(),
    announceEmbedEnabled: lenientBoolean.optional(),
    announceTemplate: messageTemplateSchema.nullable().optional(),
    noXpRolesMode: z.enum(['deny', 'allow']).optional(),
    noXpChannelsMode: z.enum(['deny', 'allow']).optional(),
    voiceXpEnabled: lenientBoolean.optional(),
    voiceXpPerMinute: lenientInt({ min: 1, max: 100 }).optional(),
    rankCard: rankCardSchema.nullable().optional(),
});
export type LevelsWrite = z.infer<typeof levelsWriteSchema>;

export const levelsReadSchema = z.object({
    enabled: z.boolean(),
    xpPerMessage: z.number(),
    cooldownSeconds: z.number(),
    announceChannelId: z.string().nullable(),
    noXpRoles: z.array(z.string()),
    noXpChannels: z.array(z.string()),
    rewards: z.array(z.object({ level: z.number(), roleId: z.string() })),
    xpRate: z.number(),
    rewardMode: z.enum(['STACK', 'REPLACE']),
    removeOnLevelDown: z.boolean(),
    resetOnLeave: z.boolean(),
    announceMode: z.enum(['DISABLED', 'CURRENT', 'CHANNEL', 'DM']),
    announceMessage: z.string().nullable(),
    announceEmbedEnabled: z.boolean(),
    announceTemplate: z.preprocess(parseTemplate, messageTemplateSchema.nullable()),
    noXpRolesMode: z.enum(['deny', 'allow']),
    noXpChannelsMode: z.enum(['deny', 'allow']),
    voiceXpEnabled: z.boolean(),
    voiceXpPerMinute: z.number(),
    rankCard: z.preprocess(
        (value) => (value == null ? null : (rankCardSchema.safeParse(value).data ?? null)),
        rankCardSchema.nullable(),
    ),
});
export type LevelsRead = z.infer<typeof levelsReadSchema>;

// ─────────────────────────────────────────
// economy
// ─────────────────────────────────────────

export const shopItemInputSchema = z.object({
    id: lenientInt({ min: 1 }).optional(),
    name: requiredText({ max: 100 }),
    description: z.preprocess((value: unknown) => (value === undefined ? null : value), optionalText({ max: 500 })),
    price: lenientInt({ min: 1, max: 10000000 }),
    roleId: nullableSnowflake,
    stock: z.preprocess(
        (value: unknown) => (value === null || value === undefined || value === '' ? null : value),
        lenientInt({ min: 0, max: 1000000 }).nullable(),
    ),
    available: z.preprocess((value: unknown) => (value === undefined ? true : value), lenientBoolean),
});
export type ShopItemInput = z.infer<typeof shopItemInputSchema>;

export const economyWriteSchema = z
    .object({
        enabled: lenientBoolean.optional(),
        currencyEmoji: requiredText({ max: 10 }).optional(),
        currencyName: requiredText({ max: 24 }).optional(),
        startBalance: lenientInt({ min: 0, max: 1000000 }).optional(),
        dailyBase: lenientInt({ min: 0, max: 100000 }).optional(),
        dailyStreakBonus: lenientInt({ min: 0, max: 10000 }).optional(),
        dailyMaxBonus: lenientInt({ min: 0, max: 100000 }).optional(),
        workMin: lenientInt({ min: 0, max: 100000 }).optional(),
        workMax: lenientInt({ min: 0, max: 100000 }).optional(),
        workCooldown: lenientInt({ min: 60, max: 86400 }).optional(),
        items: z.array(shopItemInputSchema).max(50).optional(),
    })
    .refine((value) => value.workMin === undefined || value.workMax === undefined || value.workMin <= value.workMax, {
        message: 'El pago mínimo no puede superar al máximo',
        path: ['workMin'],
    });
export type EconomyWrite = z.infer<typeof economyWriteSchema>;

export const economyReadSchema = z.object({
    enabled: z.boolean(),
    currencyEmoji: z.string(),
    currencyName: z.string(),
    startBalance: z.number(),
    dailyBase: z.number(),
    dailyStreakBonus: z.number(),
    dailyMaxBonus: z.number(),
    workMin: z.number(),
    workMax: z.number(),
    workCooldown: z.number(),
    items: z.array(
        z.object({
            id: z.number(),
            name: z.string(),
            description: z.string().nullable(),
            price: z.number(),
            roleId: z.string().nullable(),
            stock: z.number().nullable(),
            available: z.boolean(),
            purchases: z.number(),
        }),
    ),
});
export type EconomyRead = z.infer<typeof economyReadSchema>;

// ─────────────────────────────────────────
// tickets
// ─────────────────────────────────────────

export const ticketsWriteSchema = z.object({
    enabled: lenientBoolean.optional(),
    panelChannelId: nullableSnowflake.optional(),
    categoryId: nullableSnowflake.optional(),
    transcriptChannelId: nullableSnowflake.optional(),
    supportRoleId: nullableSnowflake.optional(),
    panelTitle: requiredText({ max: 100 }).optional(),
    panelDescription: requiredText({ max: 1000 }).optional(),
    buttonText: requiredText({ max: 50 }).optional(),
});
export type TicketsWrite = z.infer<typeof ticketsWriteSchema>;

export const ticketsReadSchema = z.object({
    enabled: z.boolean(),
    panelChannelId: z.string().nullable(),
    categoryId: z.string().nullable(),
    transcriptChannelId: z.string().nullable(),
    supportRoleId: z.string().nullable(),
    panelTitle: z.string(),
    panelDescription: z.string(),
    buttonText: z.string(),
    openTickets: z.number(),
});
export type TicketsRead = z.infer<typeof ticketsReadSchema>;

// ─────────────────────────────────────────
// suggestions
// ─────────────────────────────────────────

export const suggestionsWriteSchema = z.object({
    enabled: lenientBoolean.optional(),
    channelId: nullableSnowflake.optional(),
    logChannelId: nullableSnowflake.optional(),
    staffRoleId: nullableSnowflake.optional(),
    autoApprove: lenientBoolean.optional(),
});
export type SuggestionsWrite = z.infer<typeof suggestionsWriteSchema>;

export const suggestionCountsSchema = z.object({
    PENDING: z.number(),
    APPROVED: z.number(),
    REJECTED: z.number(),
});

export const suggestionsReadSchema = z.object({
    enabled: z.boolean(),
    channelId: z.string().nullable(),
    logChannelId: z.string().nullable(),
    staffRoleId: z.string().nullable(),
    autoApprove: z.boolean(),
    counts: suggestionCountsSchema,
});
export type SuggestionsRead = z.infer<typeof suggestionsReadSchema>;

// ─────────────────────────────────────────
// logger
// ─────────────────────────────────────────

export const loggerConfigInputSchema = z.object({
    event: logEventSchema,
    channelId: snowflakeSchema,
    enabled: z.preprocess((value: unknown) => (value === undefined ? true : value), lenientBoolean),
});
export type LoggerConfigInput = z.infer<typeof loggerConfigInputSchema>;

export const loggerWriteSchema = z.object({
    enabled: lenientBoolean.optional(),
    ignoreBots: lenientBoolean.optional(),
    ignoredChannels: snowflakeList.optional(),
    ignoredRoles: snowflakeList.optional(),
    configs: z.array(loggerConfigInputSchema).optional(),
});
export type LoggerWrite = z.infer<typeof loggerWriteSchema>;

export const loggerReadSchema = z.object({
    enabled: z.boolean(),
    ignoreBots: z.boolean(),
    ignoredChannels: z.array(z.string()),
    ignoredRoles: z.array(z.string()),
    configs: z.array(z.object({ event: z.string(), channelId: z.string(), enabled: z.boolean() })),
});
export type LoggerRead = z.infer<typeof loggerReadSchema>;

// ─────────────────────────────────────────
// moderation
// ─────────────────────────────────────────

export const moderationWriteSchema = z.object({
    warnLimit: lenientInt({ min: 1, max: 20 }).optional(),
    autoAction: moderationAutoActionSchema.optional(),
    autoDuration: lenientInt({ min: 60, max: 2419200 }).optional(),
});
export type ModerationWrite = z.infer<typeof moderationWriteSchema>;

export const moderationReadSchema = z.object({
    warnLimit: z.number(),
    autoAction: moderationAutoActionSchema,
    autoDuration: z.number(),
});
export type ModerationRead = z.infer<typeof moderationReadSchema>;

// ─────────────────────────────────────────
// Registro (paridad con getModule)
// ─────────────────────────────────────────

export const moduleWriteSchemas = {
    welcome: welcomeWriteSchema,
    goodbye: goodbyeWriteSchema,
    automod: automodWriteSchema,
    levels: levelsWriteSchema,
    economy: economyWriteSchema,
    tickets: ticketsWriteSchema,
    suggestions: suggestionsWriteSchema,
    logger: loggerWriteSchema,
    moderation: moderationWriteSchema,
};

export const moduleReadSchemas = {
    welcome: welcomeReadSchema,
    goodbye: goodbyeReadSchema,
    automod: automodReadSchema,
    levels: levelsReadSchema,
    economy: economyReadSchema,
    tickets: ticketsReadSchema,
    suggestions: suggestionsReadSchema,
    logger: loggerReadSchema,
    moderation: moderationReadSchema,
};

export function getModuleWriteSchema(id: string): (typeof moduleWriteSchemas)[ModuleId] | null {
    if (!isModuleId(id)) return null;
    return moduleWriteSchemas[id];
}

export function getModuleReadSchema(id: string): (typeof moduleReadSchemas)[ModuleId] | null {
    if (!isModuleId(id)) return null;
    return moduleReadSchemas[id];
}
