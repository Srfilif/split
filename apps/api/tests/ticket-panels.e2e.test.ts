process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TicketPanelData } from '@split/core';
import { TICKET_PANELS } from '../src/guilds/ticket-panels/ticket-panels.controller.js';
import { Jar, createTestApp, loginAgent } from './e2e-setup.js';
import type { TestApp } from './e2e-setup.js';

class MemoryPanels {
    private rows: TicketPanelData[] = [];
    private seq = 0;

    public async list(guildId: string): Promise<TicketPanelData[]> {
        return this.rows.filter((row) => row.guildId === guildId);
    }
    public async count(guildId: string): Promise<number> {
        return (await this.list(guildId)).length;
    }
    public async create(guildId: string, name: string, channelId: string, config: Record<string, unknown>): Promise<TicketPanelData> {
        const row: TicketPanelData = {
            id: ++this.seq, guildId, name, channelId, messageId: null, publishedAt: null,
            publishRequestedAt: null, publishError: null, config, openTickets: 0,
        };
        this.rows.push(row);
        return row;
    }
    public async update(guildId: string, id: number, data: { name: string; channelId: string; config: Record<string, unknown> }) {
        const row = this.rows.find((entry) => entry.id === id && entry.guildId === guildId);
        if (!row) return null;
        Object.assign(row, data);
        return row;
    }
    public async remove(guildId: string, id: number): Promise<boolean> {
        const before = this.rows.length;
        this.rows = this.rows.filter((row) => !(row.id === id && row.guildId === guildId));
        return this.rows.length < before;
    }
    public async requestPublish(guildId: string, id: number): Promise<boolean> {
        const row = this.rows.find((entry) => entry.id === id && entry.guildId === guildId);
        if (!row) return false;
        row.publishRequestedAt = new Date();
        return true;
    }
}

const ID = '123456789012345678';
const body = { name: 'Soporte', channelId: ID, config: {} };

describe('API e2e paneles de tickets', () => {
    let testApp: TestApp;
    let agent: Jar;

    before(async () => {
        testApp = await createTestApp([{ token: TICKET_PANELS, value: new MemoryPanels() }]);
        agent = new Jar(testApp.dispatch);
        await loginAgent(agent);
    });

    after(async () => {
        await testApp.app.close();
    });

    test('exige sesión y acceso al servidor', async () => {
        const anon = new Jar(testApp.dispatch);
        assert.equal((await anon.request({ url: '/api/guilds/g1/ticket-panels' })).statusCode, 401);
        assert.equal((await agent.request({ url: '/api/guilds/g2/ticket-panels' })).statusCode, 403);
    });

    test('crea, lista, edita, publica y borra un panel', async () => {
        const created = await agent.request({ method: 'POST', url: '/api/guilds/g1/ticket-panels', payload: body });
        assert.equal(created.statusCode, 201);
        const panel = created.json() as { id: number; config: { buttons: unknown[]; maxPerMember: number } };
        assert.equal(panel.config.buttons.length, 1, 'aplica los valores por defecto del panel');
        assert.equal(panel.config.maxPerMember, 1);

        const list = (await agent.request({ url: '/api/guilds/g1/ticket-panels' })).json() as { panels: unknown[]; limit: number };
        assert.equal(list.panels.length, 1);

        const edited = await agent.request({
            method: 'PUT',
            url: `/api/guilds/g1/ticket-panels/${panel.id}`,
            payload: { ...body, name: 'Ayuda' },
        });
        assert.equal((edited.json() as { name: string }).name, 'Ayuda');

        const publish = await agent.request({ method: 'POST', url: `/api/guilds/g1/ticket-panels/${panel.id}/publish` });
        assert.equal(publish.statusCode, 200);

        assert.equal((await agent.request({ method: 'DELETE', url: `/api/guilds/g1/ticket-panels/${panel.id}` })).statusCode, 200);
        assert.equal((await agent.request({ method: 'DELETE', url: `/api/guilds/g1/ticket-panels/${panel.id}` })).statusCode, 404);
    });

    test('rechaza datos inválidos', async () => {
        const noName = await agent.request({ method: 'POST', url: '/api/guilds/g1/ticket-panels', payload: { ...body, name: '' } });
        assert.equal(noName.statusCode, 400);
        const badChannel = await agent.request({ method: 'POST', url: '/api/guilds/g1/ticket-panels', payload: { ...body, channelId: 'x' } });
        assert.equal(badChannel.statusCode, 400);
        const badButtons = await agent.request({
            method: 'POST',
            url: '/api/guilds/g1/ticket-panels',
            payload: { ...body, config: { buttons: [] } },
        });
        assert.equal(badButtons.statusCode, 400);
    });
});
