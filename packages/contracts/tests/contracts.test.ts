import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
    authMeSchema,
    automodReadSchema,
    automodWriteSchema,
    economyReadSchema,
    economyWriteSchema,
    ERROR_STATUS,
    errorEnvelopeSchema,
    errorResponse,
    getModuleReadSchema,
    getModuleWriteSchema,
    goodbyeReadSchema,
    goodbyeWriteSchema,
    guildsResponseSchema,
    hexColor,
    lenientBoolean,
    lenientInt,
    lenientJsonStringArray,
    levelsReadSchema,
    levelsWriteSchema,
    LOG_EVENT_VALUES,
    loggerReadSchema,
    loggerWriteSchema,
    MODULE_IDS,
    moduleEnvelopeSchema,
    moderationReadSchema,
    moderationWriteSchema,
    nullableHttpUrl,
    nullableSnowflake,
    optionalText,
    overviewResponseSchema,
    publicCommandsSchema,
    publicMetaSchema,
    publicSchemaSchema,
    publicStatsSchema,
    requiredText,
    snowflakeList,
    suggestionsReadSchema,
    suggestionsWriteSchema,
    textList,
    ticketsReadSchema,
    ticketsWriteSchema,
    welcomeReadSchema,
    welcomeWriteSchema,
    zodIssuesToDetails,
} from '../src/index.js';

const ID = '123456789012345678';

function fixture(): unknown {
    const raw = fs.readFileSync(path.join(__dirname, 'fixtures', 'public-schema.json'), 'utf8');
    return JSON.parse(raw);
}

describe('publicSchema fixture (paridad con modules.js)', () => {
    test('el fixture parsea y expone los 9 módulos con campos', () => {
        const schema = publicSchemaSchema.parse(fixture());
        assert.deepEqual(schema.map((m) => m.id).sort(), [...MODULE_IDS].sort());
        for (const m of schema) {
            assert.ok(m.name.length > 0);
            assert.ok(m.fields.length > 0);
        }
    });

    test('detalles: acción de automod y grupo de bienvenida', () => {
        const schema = publicSchemaSchema.parse(fixture());
        const automod = schema.find((m) => m.id === 'automod');
        const action = automod?.fields.find((f) => f.key === 'action');
        assert.deepEqual(action?.options, ['DELETE', 'TIMEOUT', 'KICK', 'BAN']);
        const welcome = schema.find((m) => m.id === 'welcome');
        assert.ok(welcome?.fields.every((f) => f.group === 'welcome'));
    });
});

describe('LOG_EVENT_VALUES (antidrift con logEvents.js)', () => {
    test('coincide con los eventos del campo logger del fixture', () => {
        const schema = publicSchemaSchema.parse(fixture());
        const logger = schema.find((m) => m.id === 'logger');
        const eventsField = logger?.fields.find((f) => f.key === 'configs');
        assert.deepEqual(eventsField?.events?.map((e) => e.value), [...LOG_EVENT_VALUES]);
        assert.equal(LOG_EVENT_VALUES.length, 26);
    });
});

describe('primitivas (paridad con validadores legacy)', () => {
    test('lenientBoolean', () => {
        assert.equal(lenientBoolean.parse(true), true);
        assert.equal(lenientBoolean.parse('false'), false);
        assert.equal(lenientBoolean.safeParse('si').success, false);
    });

    test('lenientInt', () => {
        assert.equal(lenientInt({ min: 1, max: 10 }).parse(5), 5);
        assert.equal(lenientInt().parse('7'), 7);
        assert.equal(lenientInt({ min: 1 }).safeParse(0).success, false);
        assert.equal(lenientInt({ max: 10 }).safeParse(11).success, false);
        assert.equal(lenientInt().safeParse(1.5).success, false);
        assert.equal(lenientInt().safeParse('abc').success, false);
    });

    test('requiredText recorta y limita', () => {
        assert.equal(requiredText().parse('  hola  '), 'hola');
        assert.equal(requiredText().safeParse('').success, false);
        assert.equal(requiredText({ max: 10 }).safeParse('x'.repeat(11)).success, false);
    });

    test('optionalText: vacío → null', () => {
        assert.equal(optionalText().parse(''), null);
        assert.equal(optionalText().parse(null), null);
        assert.equal(optionalText().parse(' x '), 'x');
        assert.equal(optionalText({ max: 256 }).safeParse('x'.repeat(257)).success, false);
    });

    test('nullableSnowflake', () => {
        assert.equal(nullableSnowflake.parse(ID), ID);
        assert.equal(nullableSnowflake.parse(''), null);
        assert.equal(nullableSnowflake.parse(null), null);
        assert.equal(nullableSnowflake.safeParse('abc').success, false);
        assert.equal(nullableSnowflake.safeParse('123').success, false);
    });

    test('snowflakeList filtra vacíos y dedup', () => {
        assert.deepEqual(snowflakeList.parse(['11111', '22222', '11111']), ['11111', '22222']);
        assert.deepEqual(snowflakeList.parse('11111, 22222'), ['11111', '22222']);
        assert.deepEqual(snowflakeList.parse(null), []);
        assert.equal(snowflakeList.safeParse(['no-id']).success, false);
    });

    test('textList acepta array o multilínea, con topes', () => {
        assert.deepEqual(textList().parse('a\nb\n\na'), ['a', 'b']);
        assert.deepEqual(textList().parse(null), []);
        assert.equal(textList().safeParse(['x'.repeat(101)]).success, false);
        const many = Array.from({ length: 201 }, (_, i) => `w${i}`);
        assert.equal(textList().safeParse(many).success, false);
    });

    test('hexColor valida hexadecimal con fallback', () => {
        assert.equal(hexColor().parse('#ff0000'), '#ff0000');
        assert.equal(hexColor('#000000').parse(''), '#000000');
        assert.equal(hexColor().safeParse('rojo').success, false);
        assert.equal(hexColor().safeParse('#12345').success, false);
    });

    test('nullableHttpUrl acepta http(s), recorta a 500', () => {
        assert.equal(nullableHttpUrl.parse('https://x.com/a.png'), 'https://x.com/a.png');
        assert.equal(nullableHttpUrl.parse(''), null);
        assert.equal(nullableHttpUrl.safeParse('ftp://x').success, false);
        const long = `https://x.com/${'a'.repeat(600)}`;
        assert.equal((nullableHttpUrl.parse(long) as string).length, 500);
    });

    test('lenientJsonStringArray tolera basura', () => {
        assert.deepEqual(lenientJsonStringArray.parse('["a"]'), ['a']);
        assert.deepEqual(lenientJsonStringArray.parse('no-json'), []);
        assert.deepEqual(lenientJsonStringArray.parse(null), []);
        assert.deepEqual(lenientJsonStringArray.parse('[1]'), []);
    });
});

describe('write schemas (PUT parcial)', () => {
    test('objeto vacío = no-op en los 9 módulos', () => {
        for (const id of MODULE_IDS) {
            assert.deepEqual(getModuleWriteSchema(id)?.parse({}), {});
        }
    });

    test('claves desconocidas se ignoran', () => {
        assert.deepEqual(welcomeWriteSchema.parse({ enabled: true, hack: 1 }), { enabled: true });
    });

    test('welcome: coerciones y fallback de color', () => {
        assert.deepEqual(
            welcomeWriteSchema.parse({ enabled: 'true', channelId: ID, embedColor: '', dmMessage: '  hi ' }),
            { enabled: true, channelId: ID, embedColor: '#5865F2', dmMessage: 'hi' },
        );
        assert.equal(welcomeWriteSchema.safeParse({ channelId: 'abc' }).success, false);
    });

    test('goodbye: sin extras de welcome', () => {
        assert.deepEqual(goodbyeWriteSchema.parse({ message: 'bye' }), { message: 'bye' });
        // dmEnabled no existe aquí: se ignora como hacía pickValidated
        assert.deepEqual(goodbyeWriteSchema.parse({ dmEnabled: true }), {});
        assert.equal(goodbyeWriteSchema.safeParse({ embedImageUrl: 'notaurl' }).success, false);
    });

    test('automod: listas y rangos', () => {
        assert.deepEqual(
            automodWriteSchema.parse({
                enabled: true, bannedWords: 'spam\nscam\nspam', spamMessages: '5',
                action: 'TIMEOUT', exemptRoles: '11111, 22222',
            }),
            {
                enabled: true, bannedWords: ['spam', 'scam'], spamMessages: 5,
                action: 'TIMEOUT', exemptRoles: ['11111', '22222'],
            },
        );
        assert.equal(automodWriteSchema.safeParse({ spamMessages: 99 }).success, false);
        assert.equal(automodWriteSchema.safeParse({ action: 'NUKLEAR' }).success, false);
    });

    test('levels: recompensas con rol obligatorio', () => {
        assert.deepEqual(
            levelsWriteSchema.parse({ xpPerMessage: 10, rewards: [{ level: 5, roleId: '11111' }] }),
            { xpPerMessage: 10, rewards: [{ level: 5, roleId: '11111' }] },
        );
        assert.equal(levelsWriteSchema.safeParse({ rewards: [{ level: 0, roleId: '11111' }] }).success, false);
        assert.equal(levelsWriteSchema.safeParse({ rewards: [{ level: 5, roleId: '' }] }).success, false);
    });

    test('economy: mínimo ≤ máximo y defaults de items', () => {
        assert.equal(economyWriteSchema.safeParse({ workMin: 10, workMax: 5 }).success, false);
        assert.deepEqual(economyWriteSchema.parse({ workMin: 5, workMax: 10 }), { workMin: 5, workMax: 10 });
        assert.deepEqual(
            economyWriteSchema.parse({ items: [{ name: 'VIP', price: 100 }] }),
            {
                items: [{
                    name: 'VIP', description: null, price: 100, roleId: null, stock: null, available: true,
                }],
            },
        );
        assert.equal(economyWriteSchema.safeParse({ items: [{ name: 'x', price: 0 }] }).success, false);
        const many = Array.from({ length: 51 }, (_, i) => ({ name: `i${i}`, price: 1 }));
        assert.equal(economyWriteSchema.safeParse({ items: many }).success, false);
    });

    test('tickets: textos obligatorios', () => {
        assert.deepEqual(ticketsWriteSchema.parse({ panelTitle: 'Ayuda' }), { panelTitle: 'Ayuda' });
        assert.equal(ticketsWriteSchema.safeParse({ panelTitle: '' }).success, false);
    });

    test('suggestions: toggles e ids', () => {
        assert.deepEqual(suggestionsWriteSchema.parse({ autoApprove: 'true' }), { autoApprove: true });
        assert.equal(suggestionsWriteSchema.safeParse({ channelId: 'zzz' }).success, false);
    });

    test('logger: configs con canal obligatorio y enabled por defecto', () => {
        assert.deepEqual(
            loggerWriteSchema.parse({ configs: [{ event: 'MESSAGE_DELETE', channelId: '11111' }] }),
            { configs: [{ event: 'MESSAGE_DELETE', channelId: '11111', enabled: true }] },
        );
        assert.equal(loggerWriteSchema.safeParse({ configs: [{ event: 'NOPE', channelId: '11111' }] }).success, false);
        assert.equal(
            loggerWriteSchema.safeParse({ configs: [{ event: 'MESSAGE_DELETE', channelId: '' }] }).success,
            false,
        );
    });

    test('moderation: acciones válidas', () => {
        assert.deepEqual(moderationWriteSchema.parse({ warnLimit: 3, autoAction: 'BAN' }), { warnLimit: 3, autoAction: 'BAN' });
        assert.equal(moderationWriteSchema.safeParse({ autoAction: 'DELETE' }).success, false);
        assert.equal(moderationWriteSchema.safeParse({ warnLimit: 0 }).success, false);
    });

    test('registro: null con ids desconocidos', () => {
        assert.ok(getModuleWriteSchema('welcome'));
        assert.ok(getModuleReadSchema('welcome'));
        assert.equal(getModuleWriteSchema('noexiste'), null);
        assert.equal(getModuleReadSchema('noexiste'), null);
    });
});

describe('read schemas (forma completa)', () => {
    test('welcome / goodbye', () => {
        const base = {
            enabled: false, channelId: null, message: 'hola', embedEnabled: true, embedColor: '#5865F2',
            embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null,
        };
        assert.ok(welcomeReadSchema.safeParse({ ...base, dmEnabled: false, dmMessage: null, autoRoleId: ID }).success);
        assert.ok(goodbyeReadSchema.safeParse(base).success);
        assert.equal(welcomeReadSchema.safeParse({ ...base, dmEnabled: false }).success, false);
    });

    test('automod', () => {
        assert.ok(automodReadSchema.safeParse({
            enabled: true, antiInvite: true, antiLinks: false, antiWords: true, antiSpam: false,
            antiMention: false, antiMassEmoji: false, bannedWords: ['spam'], whitelistInvites: [],
            whitelistLinks: ['youtube.com'], spamMessages: 5, spamWindowSec: 10, maxMentions: 5,
            maxEmojis: 10, action: 'DELETE', timeoutSeconds: 600, logChannelId: null,
            exemptRoles: [], exemptChannels: [],
        }).success);
    });

    test('levels', () => {
        assert.ok(levelsReadSchema.safeParse({
            enabled: true, xpPerMessage: 15, cooldownSeconds: 60, announceChannelId: null,
            noXpRoles: [], noXpChannels: [], rewards: [{ level: 5, roleId: ID }],
            xpRate: 1, rewardMode: 'STACK', removeOnLevelDown: false, resetOnLeave: false,
            announceMode: 'CURRENT', announceMessage: null, announceEmbedEnabled: true, announceTemplate: null,
            noXpRolesMode: 'deny', noXpChannelsMode: 'deny', voiceXpEnabled: false, voiceXpPerMinute: 5, rankCard: null,
        }).success);
    });

    test('economy con items', () => {
        assert.ok(economyReadSchema.safeParse({
            enabled: true, currencyEmoji: '🪙', currencyName: 'monedas', startBalance: 100,
            dailyBase: 50, dailyStreakBonus: 10, dailyMaxBonus: 200, workMin: 20, workMax: 80,
            workCooldown: 3600,
            items: [{
                id: 1, name: 'VIP', description: null, price: 500, roleId: ID,
                stock: null, available: true, purchases: 3,
            }],
        }).success);
    });

    test('tickets con openTickets', () => {
        assert.ok(ticketsReadSchema.safeParse({
            enabled: true, panelChannelId: ID, categoryId: null, transcriptChannelId: null,
            supportRoleId: null, panelTitle: 'Soporte', panelDescription: 'Abre un ticket',
            buttonText: 'Crear', openTickets: 2,
        }).success);
    });

    test('suggestions con counts', () => {
        assert.ok(suggestionsReadSchema.safeParse({
            enabled: true, channelId: ID, logChannelId: null, staffRoleId: null,
            autoApprove: false, counts: { PENDING: 1, APPROVED: 2, REJECTED: 0 },
        }).success);
    });

    test('logger con configs', () => {
        assert.ok(loggerReadSchema.safeParse({
            enabled: true, ignoreBots: true, ignoredChannels: [], ignoredRoles: [],
            configs: [{ event: 'MESSAGE_DELETE', channelId: ID, enabled: true }],
        }).success);
    });

    test('moderation', () => {
        assert.ok(moderationReadSchema.safeParse({ warnLimit: 3, autoAction: 'TIMEOUT', autoDuration: 600 }).success);
    });
});

describe('DTOs de la API', () => {
    test('publicMeta / publicStats / publicCommands', () => {
        assert.ok(publicMetaSchema.safeParse({ clientId: 'c', authEnabled: true, inviteUrl: null }).success);
        assert.ok(publicStatsSchema.safeParse({
            online: true, guilds: 10, users: 100, commands: 102, uptimeMs: 123, ping: 42, commandsExecuted: 7,
        }).success);
        assert.ok(publicStatsSchema.safeParse({
            online: false, guilds: 0, users: 0, commands: 0, uptimeMs: 0, ping: null,
        }).success);
        assert.ok(publicCommandsSchema.safeParse({
            categories: { general: [{ name: 'ping', description: 'pong' }] },
        }).success);
    });

    test('authMe / guilds / overview / moduleEnvelope', () => {
        assert.ok(authMeSchema.safeParse({
            user: { id: '1', username: 'u', avatar: null, globalName: 'U' },
        }).success);
        assert.ok(guildsResponseSchema.safeParse({
            guilds: [{ id: '1', name: 'G', icon: null, owner: true, botIn: true }],
        }).success);
        assert.ok(overviewResponseSchema.safeParse({
            guild: { id: '1', name: 'G', icon: null, memberCount: 50 },
            structure: {
                channels: [{ id: '2', name: 'general', type: 0, parentId: null, position: 0 }],
                categories: [{ id: '3', name: 'Cat' }],
                roles: [{ id: '4', name: 'Mod', color: 0, position: 1, managed: false, everyone: false }],
            },
            configs: { welcome: { enabled: true } },
        }).success);
        assert.ok(moduleEnvelopeSchema.safeParse({ module: 'welcome', config: { enabled: true } }).success);
        assert.equal(moduleEnvelopeSchema.safeParse({ module: 'nope', config: {} }).success, false);
    });
});

describe('errores', () => {
    test('códigos mapean a estados HTTP', () => {
        assert.equal(ERROR_STATUS.VALIDATION_ERROR, 400);
        assert.equal(ERROR_STATUS.UNAUTHORIZED, 401);
        assert.equal(ERROR_STATUS.FORBIDDEN, 403);
        assert.equal(ERROR_STATUS.NOT_FOUND, 404);
        assert.equal(ERROR_STATUS.BOT_MISSING, 409);
        assert.equal(ERROR_STATUS.RATE_LIMITED, 429);
        assert.equal(ERROR_STATUS.INTERNAL, 500);
    });

    test('sobre de error y helper', () => {
        assert.deepEqual(
            errorResponse('BOT_MISSING', 'El bot no está aquí', { botIn: false }),
            { error: 'El bot no está aquí', code: 'BOT_MISSING', botIn: false },
        );
        assert.ok(errorEnvelopeSchema.safeParse({ error: 'x', code: 'NOT_FOUND' }).success);
        assert.equal(errorEnvelopeSchema.safeParse({ error: 'x', code: 'NOPE' }).success, false);
    });

    test('zodIssuesToDetails mapea campo a campo', () => {
        const parsed = welcomeWriteSchema.safeParse({ channelId: 'abc' });
        assert.equal(parsed.success, false);
        if (parsed.success) return;
        const details = zodIssuesToDetails(parsed.error);
        assert.equal(details.length, 1);
        assert.equal(details[0]?.path, 'channelId');
    });
});
