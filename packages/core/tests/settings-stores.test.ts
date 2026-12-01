import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PrismaClient } from '@prisma/client';
import { PrismaWelcomeSettingsStore } from '../src/settings/welcome.store.js';
import { PrismaAutomodSettingsStore } from '../src/settings/automod.store.js';
import { PrismaLevelsSettingsStore } from '../src/settings/levels.store.js';
import { PrismaEconomySettingsStore } from '../src/settings/economy.store.js';
import { PrismaTicketSettingsStore } from '../src/settings/tickets.store.js';
import { PrismaSuggestionSettingsStore } from '../src/settings/suggestions.store.js';
import { PrismaLoggerSettingsStore } from '../src/settings/logger.store.js';

function asPrisma(fake: unknown): PrismaClient {
    return fake as PrismaClient;
}

describe('welcome store', () => {
    test('filas ausentes → defaults (color distinto por módulo)', async () => {
        const calls: unknown[] = [];
        const fake = {
            welcomeSettings: {
                findUnique: async (args: unknown) => { calls.push(args); return null; },
            },
            leaveSettings: { findUnique: async () => null },
        };
        const store = new PrismaWelcomeSettingsStore(asPrisma(fake));
        const welcome = await store.getWelcome('g1');
        assert.equal(welcome.enabled, false);
        assert.equal(welcome.embedColor, '#5865F2');
        assert.equal(welcome.dmEnabled, false);
        const leave = await store.getLeave('g1');
        assert.equal(leave.embedColor, '#ED4245');
        assert.deepEqual(calls[0], { where: { guildId: 'g1' } });
    });

    test('update hace upsert con el patch tal cual', async () => {
        let seen: unknown = null;
        const fake = {
            welcomeSettings: {
                upsert: async (args: unknown) => { seen = args; return {}; },
            },
        };
        const store = new PrismaWelcomeSettingsStore(asPrisma(fake));
        await store.updateWelcome('g1', { enabled: true, channelId: 'c1' });
        assert.deepEqual(seen, {
            where: { guildId: 'g1' },
            update: { enabled: true, channelId: 'c1' },
            create: { guildId: 'g1', enabled: true, channelId: 'c1' },
        });
    });
});

describe('automod store', () => {
    const row = {
        enabled: true, antiInvite: true, antiLinks: false, antiWords: true, antiSpam: false,
        antiMention: false, antiMassEmoji: false, bannedWords: '["spam"]', whitelistInvites: 'basura',
        whitelistLinks: '[]', spamMessages: 5, spamWindowSec: 10, maxMentions: 5, maxEmojis: 10,
        action: 'DELETE', timeoutSeconds: 600, logChannelId: null, exemptRoles: '["r1","r1"]', exemptChannels: '[]',
    };

    test('get crea con defaults JSON y parsea listas con tolerancia', async () => {
        let seen: unknown = null;
        const fake = {
            autoModSettings: {
                upsert: async (args: unknown) => { seen = args; return row; },
            },
        };
        const store = new PrismaAutomodSettingsStore(asPrisma(fake));
        const data = await store.get('g1');
        assert.deepEqual((seen as { create: unknown }).create, {
            guildId: 'g1', whitelistInvites: '[]', whitelistLinks: '[]', bannedWords: '[]', exemptRoles: '[]', exemptChannels: '[]',
        });
        assert.deepEqual(data.bannedWords, ['spam']);
        assert.deepEqual(data.whitelistInvites, []);
        assert.deepEqual(data.exemptRoles, ['r1', 'r1']);
        assert.equal(data.action, 'DELETE');
    });

    test('update serializa listas a JSON', async () => {
        let seen: unknown = null;
        const fake = {
            autoModSettings: {
                upsert: async () => row,
                update: async (args: unknown) => { seen = args; return row; },
            },
        };
        const store = new PrismaAutomodSettingsStore(asPrisma(fake));
        await store.update('g1', { bannedWords: ['a', 'b'], spamMessages: 7 });
        assert.deepEqual((seen as { data: unknown }).data, { bannedWords: '["a","b"]', spamMessages: 7 });
    });
});

describe('levels store', () => {
    test('get mapea settings y blinda Json no-array', async () => {
        const fake = {
            levelSettings: {
                upsert: async () => ({
                    enabled: true, xpPerMessage: 15, cooldownSeconds: 60, announceChannelId: null,
                    noXpRoles: 'basura', noXpChannels: ['c1', 7],
                }),
            },
        };
        const store = new PrismaLevelsSettingsStore(asPrisma(fake));
        const data = await store.getSettings('g1');
        assert.deepEqual(data.noXpRoles, []);
        assert.deepEqual(data.noXpChannels, ['c1']);
    });

    test('update añade updatedAt; rewards list/upsert/delete', async () => {
        const seen: Record<string, unknown> = {};
        const fake = {
            levelSettings: {
                upsert: async (args: unknown) => {
                    if (Object.keys((args as { update: object }).update).length === 0) return { id: 9 };
                    seen.update = args;
                    return {};
                },
            },
            levelReward: {
                findMany: async (args: unknown) => { seen.list = args; return [{ level: 5, roleId: 'r1' }]; },
                upsert: async (args: unknown) => { seen.upsert = args; return {}; },
                deleteMany: async (args: unknown) => { seen.delete = args; return {}; },
            },
        };
        const store = new PrismaLevelsSettingsStore(asPrisma(fake));
        await store.updateSettings('g1', { xpPerMessage: 10 });
        assert.ok((seen.update as { update: { updatedAt: unknown } }).update.updatedAt instanceof Date);
        assert.deepEqual(await store.listRewards('g1'), [{ level: 5, roleId: 'r1' }]);
        await store.upsertReward('g1', 5, 'r2');
        assert.deepEqual((seen.upsert as { where: unknown }).where, { settingsId_level: { settingsId: 9, level: 5 } });
        await store.deleteReward('g1', 5);
        assert.deepEqual(seen.delete, { where: { guildId: 'g1', level: 5 } });
    });
});

describe('economy store', () => {
    const settingsRow = {
        enabled: true, currencyEmoji: '🪙', currencyName: 'monedas', startBalance: 100,
        dailyBase: 250, dailyStreakBonus: 50, dailyMaxBonus: 500, workMin: 50, workMax: 150, workCooldown: 3600,
    };

    test('get/update settings (update sin updatedAt, como legacy)', async () => {
        let seen: unknown = null;
        const fake = {
            economySettings: {
                upsert: async () => ({ id: 3, ...settingsRow }),
                update: async (args: unknown) => { seen = args; return {}; },
            },
        };
        const store = new PrismaEconomySettingsStore(asPrisma(fake));
        const data = await store.getSettings('g1');
        assert.equal(data.currencyEmoji, '🪙');
        await store.updateSettings('g1', { workMin: 10 });
        assert.deepEqual(seen, { where: { guildId: 'g1' }, data: { workMin: 10 } });
    });

    test('items: listar ordenados, crear con settingsId, update/delete por guild', async () => {
        const seen: Record<string, unknown> = {};
        const fake = {
            economySettings: { upsert: async () => ({ id: 3 }) },
            economyShopItem: {
                findMany: async (args: unknown) => {
                    seen.list = args;
                    return [{ id: 1, name: 'VIP', description: null, price: 500, roleId: null, stock: null, available: true, purchases: 0 }];
                },
                create: async (args: unknown) => {
                    seen.create = args;
                    return { id: 2, name: 'N', description: null, price: 1, roleId: null, stock: null, available: true, purchases: 0 };
                },
                updateMany: async (args: unknown) => { seen.update = args; return {}; },
                deleteMany: async (args: unknown) => { seen.delete = args; return {}; },
            },
        };
        const store = new PrismaEconomySettingsStore(asPrisma(fake));
        const items = await store.listItems('g1');
        assert.deepEqual(seen.list, { where: { guildId: 'g1' }, orderBy: { price: 'asc' } });
        assert.equal(items[0]?.id, 1);
        const created = await store.createItem('g1', { name: 'N', description: null, price: 1, roleId: null, stock: null, available: true });
        assert.equal(created.id, 2);
        assert.deepEqual((seen.create as { data: unknown }).data, {
            guildId: 'g1', settingsId: 3, name: 'N', description: null, price: 1, roleId: null, stock: null, available: true,
        });
        await store.updateItem('g1', 1, { name: 'N', description: null, price: 2, roleId: null, stock: null, available: true });
        assert.deepEqual((seen.update as { where: unknown }).where, { id: 1, guildId: 'g1' });
        await store.deleteItem('g1', 1);
        assert.deepEqual(seen.delete, { where: { id: 1, guildId: 'g1' } });
    });

    test('getItem, filtro available y conteo de borrado', async () => {
        const seen: Record<string, unknown> = {};
        const fake = {
            economyShopItem: {
                findMany: async (args: unknown) => { seen.list = args; return []; },
                findFirst: async (args: unknown) => { seen.get = args; return null; },
                deleteMany: async (args: unknown) => { seen.delete = args; return { count: 2 }; },
            },
        };
        const store = new PrismaEconomySettingsStore(asPrisma(fake));
        await store.listItems('g1', true);
        assert.deepEqual(seen.list, { where: { guildId: 'g1', available: true }, orderBy: { price: 'asc' } });
        assert.equal(await store.getItem('g1', 9), null);
        assert.deepEqual(seen.get, { where: { id: 9, guildId: 'g1' } });
        assert.deepEqual(await store.deleteItem('g1', 9), { count: 2 });
    });
});

describe('tickets store', () => {
    test('settings con updatedAt y conteo de abiertos', async () => {
        let updateSeen: unknown = null;
        let countSeen: unknown = null;
        const fake = {
            ticketSettings: {
                upsert: async (args: unknown) => {
                    if ('update' in (args as object) && Object.keys((args as { update: object }).update).length > 0) {
                        updateSeen = args;
                        return {};
                    }
                    return {
                        enabled: false, panelChannelId: null, categoryId: null, transcriptChannelId: null,
                        supportRoleId: null, panelTitle: 'T', panelDescription: 'D', buttonText: 'B',
                    };
                },
            },
            ticket: {
                count: async (args: unknown) => { countSeen = args; return 4; },
            },
        };
        const store = new PrismaTicketSettingsStore(asPrisma(fake));
        const data = await store.getSettings('g1');
        assert.equal(data.panelTitle, 'T');
        await store.updateSettings('g1', { enabled: true });
        assert.ok((updateSeen as { update: { updatedAt: unknown } }).update.updatedAt instanceof Date);
        assert.equal(await store.countOpen('g1'), 4);
        assert.deepEqual(countSeen, { where: { guildId: 'g1', status: { not: 'CLOSED' } } });
    });
});

describe('suggestions store', () => {
    test('countByStatus agrega con ceros por defecto', async () => {
        const fake = {
            suggestionSettings: {
                upsert: async () => ({ enabled: false, channelId: null, logChannelId: null, staffRoleId: null, autoApprove: false }),
            },
            suggestion: {
                groupBy: async () => ([
                    { status: 'APPROVED', _count: { status: 2 } },
                ]),
            },
        };
        const store = new PrismaSuggestionSettingsStore(asPrisma(fake));
        assert.deepEqual(await store.countByStatus('g1'), { PENDING: 0, APPROVED: 2, REJECTED: 0 });
    });
});

describe('logger store', () => {
    test('fila ausente → enabled false, ignoreBots true, listas vacías', async () => {
        const fake = {
            guildLoggerSettings: { findUnique: async () => null },
        };
        const store = new PrismaLoggerSettingsStore(asPrisma(fake));
        assert.deepEqual(await store.getSettings('g1'), {
            enabled: false, ignoreBots: true, ignoredChannels: [], ignoredRoles: [], configs: [],
        });
    });

    test('setEnabled, opciones parciales y sync de configs', async () => {
        const seen: Record<string, unknown> = {};
        const fake = {
            guildLoggerSettings: {
                upsert: async (args: unknown) => { seen.settings = args; return { id: 5 }; },
            },
            loggerConfig: {
                findMany: async (args: unknown) => {
                    seen.list = args;
                    return [{ event: 'MESSAGE_DELETE', channelId: 'c1', enabled: true, useEmbed: true, color: '#ED4245' }];
                },
                upsert: async (args: unknown) => { seen.upsert = args; return {}; },
                deleteMany: async (args: unknown) => { seen.delete = args; return {}; },
            },
        };
        const store = new PrismaLoggerSettingsStore(asPrisma(fake));
        await store.setEnabled('g1', true);
        assert.deepEqual(seen.settings, { where: { guildId: 'g1' }, update: { enabled: true }, create: { guildId: 'g1', enabled: true } });
        await store.updateOptions('g1', { ignoreBots: false });
        assert.deepEqual((seen.settings as { update: unknown }).update, { ignoreBots: false });
        assert.deepEqual(await store.listConfigs('g1'), [{ event: 'MESSAGE_DELETE', channelId: 'c1', enabled: true, useEmbed: true, color: '#ED4245' }]);
        await store.upsertConfig('g1', 'MESSAGE_DELETE', { channelId: 'c9', enabled: false });
        assert.deepEqual((seen.upsert as { where: unknown }).where, { guildId_event: { guildId: 'g1', event: 'MESSAGE_DELETE' } });
        await store.deleteConfig('g1', 'MESSAGE_DELETE');
        assert.deepEqual(seen.delete, { where: { guildId: 'g1', event: 'MESSAGE_DELETE' } });
    });

    test('findSettings/getConfig: null vs fila, toggleEvent y resetAll', async () => {
        const seen: Record<string, unknown> = {};
        const row = { event: 'MESSAGE_DELETE', channelId: 'c1', enabled: true, useEmbed: false, color: '#111111' };
        const fake = {
            guildLoggerSettings: {
                findUnique: async () => ({ enabled: true, ignoreBots: false, ignoredChannels: ['c9'], ignoredRoles: [], configs: [row] }),
                deleteMany: async (args: unknown) => ({ op: 'settings', args }),
            },
            loggerConfig: {
                findUnique: async (args: unknown) => { seen.found = args; return row; },
                update: async (args: unknown) => { seen.toggle = args; return {}; },
                deleteMany: async (args: unknown) => ({ op: 'configs', args }),
            },
            $transaction: async (ops: unknown) => { seen.tx = ops; return []; },
        };
        const store = new PrismaLoggerSettingsStore(asPrisma(fake));
        assert.deepEqual(await store.findSettings('g1'), {
            enabled: true, ignoreBots: false, ignoredChannels: ['c9'], ignoredRoles: [], configs: [row],
        });
        assert.deepEqual(await store.getConfig('g1', 'MESSAGE_DELETE'), row);
        await store.toggleEvent('g1', 'MESSAGE_DELETE', false);
        assert.equal((seen.toggle as { data: { enabled: boolean } }).data.enabled, false);
        assert.ok((seen.toggle as { data: { updatedAt: Date } }).data.updatedAt instanceof Date);
        await store.resetAll('g1');
        assert.equal((seen.tx as unknown[]).length, 2);

        const empty = new PrismaLoggerSettingsStore(asPrisma({
            guildLoggerSettings: { findUnique: async () => null },
            loggerConfig: { findUnique: async () => null },
        }));
        assert.equal(await empty.findSettings('g1'), null);
        assert.equal(await empty.getConfig('g1', 'MESSAGE_DELETE'), null);
        await assert.rejects(() => empty.toggleEvent('g1', 'MESSAGE_DELETE', true), /no está configurado/);
        await assert.rejects(() => store.upsertConfig('g1', 'NOPE', { channelId: 'c1', enabled: true }), /Evento inválido/);
        await assert.rejects(() => store.toggleEvent('g1', 'NOPE', true), /Evento inválido/);
    });
});
