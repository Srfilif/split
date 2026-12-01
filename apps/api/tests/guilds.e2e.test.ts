process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type {
    AutomodSettingsData,
    AutomodSettingsPatch,
    AutomodSettingsStore,
    EconomySettingsData,
    EconomySettingsPatch,
    EconomySettingsStore,
    LevelsSettingsData,
    LevelsSettingsPatch,
    LevelsSettingsStore,
    LevelRewardData,
    LoggerConfigPatch,
    LoggerEventConfig,
    LoggerOptionsPatch,
    LoggerSettingsData,
    LoggerSettingsStore,
    NewShopItem,
    ShopItemData,
    SuggestionCounts,
    SuggestionSettingsData,
    SuggestionSettingsPatch,
    SuggestionSettingsStore,
    TicketSettingsData,
    TicketSettingsPatch,
    TicketSettingsStore,
    WelcomeSettingsData,
    WelcomeSettingsPatch,
    WelcomeSettingsStore,
    LeaveSettingsData,
    LeaveSettingsPatch,
} from '@split/core';
import { AUTOMOD_STORE } from '../src/guilds/automod/automod.service.js';
import { ECONOMY_STORE } from '../src/guilds/economy/economy.service.js';
import { LEVELS_STORE } from '../src/guilds/levels/levels.service.js';
import { LOGGER_STORE } from '../src/guilds/logger/logger.service.js';
import { MODERATION_CONFIG_REPO } from '../src/guilds/moderation/moderation.service.js';
import { SUGGESTIONS_STORE } from '../src/guilds/suggestions/suggestions.service.js';
import { TICKETS_STORE } from '../src/guilds/tickets/tickets.service.js';
import { WELCOME_STORE } from '../src/guilds/welcome/welcome.service.js';
import { FakeModerationConfigRepo, Jar, createTestApp, loginAgent } from './e2e-setup.js';
import type { Dispatch, FakeBotPresence, FakeDiscordOAuth, TestApp } from './e2e-setup.js';

class FakeWelcomeStore implements WelcomeSettingsStore {
    public welcome: WelcomeSettingsData = {
        enabled: false, channelId: null, message: null, embedEnabled: false, embedColor: '#5865F2',
        embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null, template: null,
        dmEnabled: false, dmMessage: null, autoRoleId: null,
    };
    public leave: LeaveSettingsData = {
        enabled: false, channelId: null, message: null, embedEnabled: false, embedColor: '#ED4245',
        embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null, template: null,
    };

    public async getWelcome(_guildId: string): Promise<WelcomeSettingsData> {
        return { ...this.welcome };
    }

    public async getLeave(_guildId: string): Promise<LeaveSettingsData> {
        return { ...this.leave };
    }

    public async findWelcome(guildId: string): Promise<WelcomeSettingsData | null> {
        return this.getWelcome(guildId);
    }

    public async findLeave(guildId: string): Promise<LeaveSettingsData | null> {
        return this.getLeave(guildId);
    }

    public async updateWelcome(_guildId: string, patch: WelcomeSettingsPatch): Promise<void> {
        Object.assign(this.welcome, patch);
    }

    public async updateLeave(_guildId: string, patch: LeaveSettingsPatch): Promise<void> {
        Object.assign(this.leave, patch);
    }
}

class FakeAutomodStore implements AutomodSettingsStore {
    public settings: AutomodSettingsData = {
        enabled: false, antiInvite: true, antiLinks: false, antiWords: true, antiSpam: true,
        antiMention: true, antiMassEmoji: false, bannedWords: [], whitelistInvites: [], whitelistLinks: [],
        spamMessages: 5, spamWindowSec: 5, maxMentions: 5, maxEmojis: 10, action: 'DELETE',
        timeoutSeconds: 600, logChannelId: null, exemptRoles: [], exemptChannels: [],
    };

    public async get(_guildId: string): Promise<AutomodSettingsData> {
        return { ...this.settings, bannedWords: [...this.settings.bannedWords] };
    }

    public async update(_guildId: string, patch: AutomodSettingsPatch): Promise<void> {
        Object.assign(this.settings, patch);
    }
}

class FakeLevelsStore implements LevelsSettingsStore {
    public settings: LevelsSettingsData = {
        enabled: true, xpPerMessage: 15, cooldownSeconds: 60, announceChannelId: null, noXpRoles: [], noXpChannels: [],
        xpRate: 1, rewardMode: 'STACK', removeOnLevelDown: false, resetOnLeave: false,
        announceMode: 'CURRENT', announceMessage: null, announceEmbedEnabled: true, announceTemplate: null,
        noXpRolesMode: 'deny', noXpChannelsMode: 'deny', voiceXpEnabled: false, voiceXpPerMinute: 5, rankCard: null,
    };
    public rewards: LevelRewardData[] = [];
    public updateCalls = 0;

    public async getSettings(_guildId: string): Promise<LevelsSettingsData> {
        return { ...this.settings };
    }

    public async updateSettings(_guildId: string, patch: LevelsSettingsPatch): Promise<void> {
        this.updateCalls += 1;
        Object.assign(this.settings, patch);
    }

    public async listRewards(_guildId: string): Promise<LevelRewardData[]> {
        return this.rewards.map((reward) => ({ ...reward }));
    }

    public async upsertReward(_guildId: string, level: number, roleId: string): Promise<void> {
        this.rewards = this.rewards.filter((reward) => reward.level !== level);
        this.rewards.push({ level, roleId });
    }

    public async deleteReward(_guildId: string, level: number): Promise<void> {
        this.rewards = this.rewards.filter((reward) => reward.level !== level);
    }
}

class FakeEconomyStore implements EconomySettingsStore {
    public settings: EconomySettingsData = {
        enabled: true, currencyEmoji: '🪙', currencyName: 'monedas', startBalance: 100,
        dailyBase: 250, dailyStreakBonus: 50, dailyMaxBonus: 500, workMin: 50, workMax: 150, workCooldown: 3600,
    };
    public items: ShopItemData[] = [];
    private nextId = 1;

    public async getSettings(_guildId: string): Promise<EconomySettingsData> {
        return { ...this.settings };
    }

    public async updateSettings(_guildId: string, patch: EconomySettingsPatch): Promise<void> {
        Object.assign(this.settings, patch);
    }

    public async listItems(_guildId: string): Promise<ShopItemData[]> {
        return this.items.map((item) => ({ ...item }));
    }

    public async createItem(_guildId: string, input: NewShopItem): Promise<ShopItemData> {
        const created = { id: this.nextId, purchases: 0, ...input };
        this.nextId += 1;
        this.items.push(created);
        return { ...created };
    }

    public async updateItem(_guildId: string, itemId: number, patch: NewShopItem): Promise<void> {
        const item = this.items.find((entry) => entry.id === itemId);
        if (item) Object.assign(item, patch);
    }

    public async getItem(_guildId: string, itemId: number): Promise<ShopItemData | null> {
        const found = this.items.find((entry) => entry.id === itemId);
        return found ? { ...found } : null;
    }

    public async deleteItem(_guildId: string, itemId: number): Promise<{ count: number }> {
        const before = this.items.length;
        this.items = this.items.filter((entry) => entry.id !== itemId);
        return { count: before - this.items.length };
    }
}

class FakeTicketsStore implements TicketSettingsStore {
    public settings: TicketSettingsData = {
        enabled: false, panelChannelId: null, categoryId: null, transcriptChannelId: null,
        supportRoleId: null, panelTitle: 'T', panelDescription: 'D', buttonText: 'B',
    };
    public openCount = 2;

    public async getSettings(_guildId: string): Promise<TicketSettingsData> {
        return { ...this.settings };
    }

    public async updateSettings(_guildId: string, patch: TicketSettingsPatch): Promise<void> {
        Object.assign(this.settings, patch);
    }

    public async countOpen(_guildId: string): Promise<number> {
        return this.openCount;
    }
}

class FakeSuggestionsStore implements SuggestionSettingsStore {
    public settings: SuggestionSettingsData = {
        enabled: false, channelId: null, logChannelId: null, staffRoleId: null, autoApprove: false,
    };
    public counts: SuggestionCounts = { PENDING: 1, APPROVED: 2, REJECTED: 0 };

    public async getSettings(_guildId: string): Promise<SuggestionSettingsData> {
        return { ...this.settings };
    }

    public async updateSettings(_guildId: string, patch: SuggestionSettingsPatch): Promise<void> {
        Object.assign(this.settings, patch);
    }

    public async countByStatus(_guildId: string): Promise<SuggestionCounts> {
        return { ...this.counts };
    }
}

class FakeLoggerStore implements LoggerSettingsStore {
    public settings = { enabled: false, ignoreBots: true, ignoredChannels: [] as string[], ignoredRoles: [] as string[] };
    public configs: LoggerEventConfig[] = [];
    public optionUpdates = 0;

    public async getSettings(_guildId: string): Promise<LoggerSettingsData> {
        return { ...this.settings, configs: this.configs.map((config) => ({ ...config })) };
    }

    public async findSettings(guildId: string): Promise<LoggerSettingsData | null> {
        return this.getSettings(guildId);
    }

    public async getConfig(_guildId: string, event: string): Promise<LoggerEventConfig | null> {
        return this.configs.find((config) => config.event === event) ?? null;
    }

    public async setEnabled(_guildId: string, enabled: boolean): Promise<void> {
        this.settings.enabled = enabled;
    }

    public async updateOptions(_guildId: string, patch: LoggerOptionsPatch): Promise<void> {
        this.optionUpdates += 1;
        Object.assign(this.settings, patch);
    }

    public async listConfigs(_guildId: string): Promise<LoggerEventConfig[]> {
        return this.configs.map((config) => ({ ...config }));
    }

    public async upsertConfig(_guildId: string, event: string, data: LoggerConfigPatch): Promise<void> {
        this.configs = this.configs.filter((config) => config.event !== event);
        this.configs.push({ event, useEmbed: true, color: '#5865F2', ...data });
    }

    public async toggleEvent(_guildId: string, event: string, enabled: boolean): Promise<void> {
        const config = this.configs.find((entry) => entry.event === event);
        if (!config) throw new Error(`El evento ${event} no está configurado`);
        config.enabled = enabled;
    }

    public async deleteConfig(_guildId: string, event: string): Promise<void> {
        this.configs = this.configs.filter((config) => config.event !== event);
    }

    public async resetAll(_guildId: string): Promise<void> {
        this.configs = [];
        this.settings = { enabled: false, ignoreBots: true, ignoredChannels: [], ignoredRoles: [] };
    }
}

describe('API e2e guilds', () => {
    let app: TestApp['app'];
    let dispatch: Dispatch;
    let stores: {
        welcome: FakeWelcomeStore;
        automod: FakeAutomodStore;
        levels: FakeLevelsStore;
        economy: FakeEconomyStore;
        tickets: FakeTicketsStore;
        suggestions: FakeSuggestionsStore;
        logger: FakeLoggerStore;
    };
    let oauth: FakeDiscordOAuth;
    let presence: FakeBotPresence;

    before(async () => {
        stores = {
            welcome: new FakeWelcomeStore(),
            automod: new FakeAutomodStore(),
            levels: new FakeLevelsStore(),
            economy: new FakeEconomyStore(),
            tickets: new FakeTicketsStore(),
            suggestions: new FakeSuggestionsStore(),
            logger: new FakeLoggerStore(),
        };
        const moderation = new FakeModerationConfigRepo();
        moderation.seed('g1', { warnLimit: 3, autoAction: 'TIMEOUT', autoDuration: 600 });
        const testApp = await createTestApp([
            { token: WELCOME_STORE, value: stores.welcome },
            { token: AUTOMOD_STORE, value: stores.automod },
            { token: LEVELS_STORE, value: stores.levels },
            { token: ECONOMY_STORE, value: stores.economy },
            { token: TICKETS_STORE, value: stores.tickets },
            { token: SUGGESTIONS_STORE, value: stores.suggestions },
            { token: LOGGER_STORE, value: stores.logger },
            { token: MODERATION_CONFIG_REPO, value: moderation },
        ]);
        app = testApp.app;
        dispatch = testApp.dispatch;
        oauth = testApp.oauth;
        presence = testApp.presence;
    });

    after(async () => {
        await app.close();
    });

    async function authed(): Promise<Jar> {
        const agent = new Jar(dispatch);
        await loginAgent(agent);
        return agent;
    }

    test('GET /api/modules expone los 9 módulos', async () => {
        const agent = await authed();
        const res = await agent.request({ url: '/api/modules' });
        assert.equal(res.statusCode, 200);
        const body = res.json() as { modules: Array<{ id: string; fields: unknown[] }> };
        assert.deepEqual(body.modules.map((module) => module.id).sort(), [
            'automod', 'economy', 'goodbye', 'levels', 'logger', 'moderation', 'suggestions', 'tickets', 'welcome',
        ]);
        assert.ok(body.modules.every((module) => module.fields.length > 0));
    });

    test('GET /api/guilds lista gestionables con botIn primero', async () => {
        oauth.guilds.push({ id: 'g3', name: 'Tres', icon: null, owner: false, permissions: String(0x20) });
        presence.botIn.delete('g3');
        const agent = await authed();
        const res = await agent.request({ url: '/api/guilds' });
        assert.equal(res.statusCode, 200);
        const body = res.json() as { guilds: Array<{ id: string; botIn: boolean }> };
        assert.deepEqual(body.guilds.map((guild) => guild.id), ['g1', 'g3']);
        assert.deepEqual(body.guilds.map((guild) => guild.botIn), [true, false]);
    });

    test('GET /api/guilds/:id/overview agrega estructura y configs', async () => {
        const agent = await authed();
        const res = await agent.request({ url: '/api/guilds/g1/overview' });
        assert.equal(res.statusCode, 200);
        const body = res.json() as {
            guild: { id: string; memberCount: number | null };
            structure: { channels: unknown[]; categories: unknown[]; roles: unknown[] };
            configs: Record<string, unknown>;
        };
        assert.equal(body.guild.id, 'g1');
        assert.equal(body.guild.memberCount, null);
        assert.deepEqual(body.structure, { channels: [], categories: [], roles: [] });
        assert.equal(Object.keys(body.configs).length, 9);
        assert.deepEqual(
            (body.configs.moderation as { warnLimit: number }).warnLimit,
            3,
        );
    });

    test('welcome/goodbye: ciclo GET/PUT', async () => {
        const agent = await authed();
        const get = await agent.request({ url: '/api/guilds/g1/welcome' });
        assert.deepEqual(get.json(), {
            module: 'welcome',
            config: {
                enabled: false, channelId: null, message: null, embedEnabled: false, embedColor: '#5865F2',
                embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null, template: null,
                dmEnabled: false, dmMessage: null, autoRoleId: null,
            },
        });
        const put = await agent.request({
            url: '/api/guilds/g1/welcome', method: 'PUT', payload: { enabled: true, channelId: '111111111111111111', embedColor: '' },
        });
        assert.equal(put.statusCode, 200);
        assert.deepEqual((put.json() as { config: Record<string, unknown> }).config, {
            enabled: true, channelId: '111111111111111111', message: null, embedEnabled: false, embedColor: '#5865F2',
            embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null, template: null,
            dmEnabled: false, dmMessage: null, autoRoleId: null,
        });
        const invalid = await agent.request({
            url: '/api/guilds/g1/welcome', method: 'PUT', payload: { channelId: 'no-id' },
        });
        assert.equal(invalid.statusCode, 400);

        const goodbye = await agent.request({ url: '/api/guilds/g1/goodbye' });
        assert.equal((goodbye.json() as { config: { embedColor: string } }).config.embedColor, '#ED4245');
        await agent.request({ url: '/api/guilds/g1/goodbye', method: 'PUT', payload: { message: 'adiós' } });
        const reread = await agent.request({ url: '/api/guilds/g1/goodbye' });
        assert.equal((reread.json() as { config: { message: string } }).config.message, 'adiós');
    });

    test('automod: PUT válido e inválido', async () => {
        const agent = await authed();
        const put = await agent.request({
            url: '/api/guilds/g1/automod', method: 'PUT',
            payload: { antiLinks: true, bannedWords: ['x'], spamMessages: 7, action: 'TIMEOUT' },
        });
        assert.equal(put.statusCode, 200);
        const body = put.json() as { config: Record<string, unknown> };
        assert.equal(body.config.antiLinks, true);
        assert.deepEqual(body.config.bannedWords, ['x']);
        const invalid = await agent.request({
            url: '/api/guilds/g1/automod', method: 'PUT', payload: { spamMessages: 99 },
        });
        assert.equal(invalid.statusCode, 400);
        assert.equal((invalid.json() as { details: Array<{ path: string }> }).details[0]?.path, 'spamMessages');
    });

    test('levels: PUT {} no toca settings; rewards hacen sync', async () => {
        const agent = await authed();
        const before = stores.levels.updateCalls;
        await agent.request({ url: '/api/guilds/g1/levels', method: 'PUT', payload: {} });
        assert.equal(stores.levels.updateCalls, before);
        await agent.request({
            url: '/api/guilds/g1/levels', method: 'PUT',
            payload: { xpPerMessage: 20, rewards: [{ level: 5, roleId: '111111111111111112' }, { level: 10, roleId: '222222222222222222' }] },
        });
        const get = await agent.request({ url: '/api/guilds/g1/levels' });
        assert.equal((get.json() as { config: { xpPerMessage: number } }).config.xpPerMessage, 20);
        assert.deepEqual((get.json() as { config: { rewards: unknown } }).config.rewards, [
            { level: 5, roleId: '111111111111111112' },
            { level: 10, roleId: '222222222222222222' },
        ]);
        await agent.request({
            url: '/api/guilds/g1/levels', method: 'PUT', payload: { rewards: [{ level: 10, roleId: '999999999999999999' }] },
        });
        const synced = await agent.request({ url: '/api/guilds/g1/levels' });
        assert.deepEqual((synced.json() as { config: { rewards: unknown } }).config.rewards, [{ level: 10, roleId: '999999999999999999' }]);
    });

    test('economy: cross-check min/max e items con sync', async () => {
        const agent = await authed();
        const badRange = await agent.request({
            url: '/api/guilds/g1/economy', method: 'PUT', payload: { workMin: 10, workMax: 5 },
        });
        assert.equal(badRange.statusCode, 400);
        const created = await agent.request({
            url: '/api/guilds/g1/economy', method: 'PUT', payload: { items: [{ name: 'VIP', price: 100 }] },
        });
        assert.equal(created.statusCode, 200);
        const items = (created.json() as { config: { items: Array<{ id: number; name: string; available: boolean }> } }).config.items;
        assert.equal(items.length, 1);
        assert.equal(items[0]?.available, true);
        const itemId = items[0]?.id ?? 0;
        await agent.request({
            url: '/api/guilds/g1/economy', method: 'PUT',
            payload: { items: [{ id: itemId, name: 'VIP+', price: 200 }] },
        });
        const updated = await agent.request({ url: '/api/guilds/g1/economy' });
        assert.equal((updated.json() as { config: { items: Array<{ price: number }> } }).config.items[0]?.price, 200);
        const ghost = await agent.request({
            url: '/api/guilds/g1/economy', method: 'PUT', payload: { items: [{ id: 999, name: 'X', price: 1 }] },
        });
        assert.equal(ghost.statusCode, 400);
        await agent.request({ url: '/api/guilds/g1/economy', method: 'PUT', payload: { items: [] } });
        const emptied = await agent.request({ url: '/api/guilds/g1/economy' });
        assert.deepEqual((emptied.json() as { config: { items: unknown[] } }).config.items, []);
    });

    test('tickets/suggestions: ciclo básico', async () => {
        const agent = await authed();
        const tickets = await agent.request({ url: '/api/guilds/g1/tickets' });
        assert.equal((tickets.json() as { config: { openTickets: number } }).config.openTickets, 2);
        await agent.request({ url: '/api/guilds/g1/tickets', method: 'PUT', payload: { panelTitle: 'Ayuda!' } });
        const reread = await agent.request({ url: '/api/guilds/g1/tickets' });
        assert.equal((reread.json() as { config: { panelTitle: string } }).config.panelTitle, 'Ayuda!');
        const invalid = await agent.request({ url: '/api/guilds/g1/tickets', method: 'PUT', payload: { panelTitle: '' } });
        assert.equal(invalid.statusCode, 400);

        const suggestions = await agent.request({ url: '/api/guilds/g1/suggestions' });
        assert.deepEqual((suggestions.json() as { config: { counts: unknown } }).config.counts, { PENDING: 1, APPROVED: 2, REJECTED: 0 });
        await agent.request({ url: '/api/guilds/g1/suggestions', method: 'PUT', payload: { autoApprove: true } });
        const rereadS = await agent.request({ url: '/api/guilds/g1/suggestions' });
        assert.equal((rereadS.json() as { config: { autoApprove: boolean } }).config.autoApprove, true);
    });

    test('logger: toggle, opciones y sync de configs', async () => {
        const agent = await authed();
        const get = await agent.request({ url: '/api/guilds/g1/logger' });
        assert.deepEqual(get.json(), {
            module: 'logger',
            config: { enabled: false, ignoreBots: true, ignoredChannels: [], ignoredRoles: [], configs: [] },
        });
        await agent.request({
            url: '/api/guilds/g1/logger', method: 'PUT',
            payload: { enabled: true, configs: [{ event: 'MESSAGE_DELETE', channelId: '111111111111111111' }] },
        });
        const reread = await agent.request({ url: '/api/guilds/g1/logger' });
        assert.deepEqual((reread.json() as { config: { configs: unknown } }).config.configs, [
            { event: 'MESSAGE_DELETE', channelId: '111111111111111111', enabled: true },
        ]);
        const invalid = await agent.request({
            url: '/api/guilds/g1/logger', method: 'PUT', payload: { configs: [{ event: 'NOPE', channelId: '111111111111111111' }] },
        });
        assert.equal(invalid.statusCode, 400);
        const before = stores.logger.optionUpdates;
        await agent.request({ url: '/api/guilds/g1/logger', method: 'PUT', payload: {} });
        assert.equal(stores.logger.optionUpdates, before);
    });

    test('módulo desconocido → 404', async () => {
        const agent = await authed();
        const res = await agent.request({ url: '/api/guilds/g1/nope' });
        assert.equal(res.statusCode, 404);
        assert.equal((res.json() as { code: string }).code, 'NOT_FOUND');
    });
});
