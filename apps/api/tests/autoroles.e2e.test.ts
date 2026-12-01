process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { RoleMenuData } from '@split/core';
import { AUTOROLES_STORE, ROLE_MENU_STORE } from '../src/guilds/autoroles/autoroles.controller.js';
import { Jar, createTestApp, loginAgent } from './e2e-setup.js';
import type { TestApp } from './e2e-setup.js';

class MemoryAutoRoles {
    public configs = new Map<string, Record<string, unknown>>();
    public async getConfig(guildId: string) { return this.configs.get(guildId) ?? null; }
    public async saveConfig(guildId: string, config: Record<string, unknown>) { this.configs.set(guildId, config); }
    public async countPending() { return 2; }
}

class MemoryMenus {
    private rows: RoleMenuData[] = [];
    private seq = 0;
    public async list(guildId: string) { return this.rows.filter((r) => r.guildId === guildId); }
    public async count(guildId: string) { return (await this.list(guildId)).length; }
    public async create(guildId: string, name: string, channelId: string, config: Record<string, unknown>) {
        const row: RoleMenuData = { id: ++this.seq, guildId, name, channelId, messageId: null, publishedAt: null, publishRequestedAt: null, publishError: null, config };
        this.rows.push(row);
        return row;
    }
    public async get(guildId: string, id: number) { return this.rows.find((r) => r.id === id && r.guildId === guildId) ?? null; }
    public async update(guildId: string, id: number, data: { name: string; channelId: string; config: Record<string, unknown> }) {
        const row = await this.get(guildId, id);
        if (!row) return null;
        Object.assign(row, data);
        return row;
    }
    public async remove(guildId: string, id: number) {
        const before = this.rows.length;
        this.rows = this.rows.filter((r) => !(r.id === id && r.guildId === guildId));
        return this.rows.length < before;
    }
    public async requestPublish(guildId: string, id: number) {
        const row = await this.get(guildId, id);
        if (!row) return false;
        row.publishRequestedAt = new Date();
        return true;
    }
}

const ROLE = '111111111111111111';
const ROLE2 = '222222222222222222';
const CHANNEL = '333333333333333333';
const menuBody = (extra: Record<string, unknown> = {}) => ({
    name: 'Colores', channelId: CHANNEL, config: { items: [{ roleId: ROLE, label: 'Rojo' }, { roleId: ROLE2, label: 'Azul' }], ...extra },
});

describe('API e2e autoroles y menús de roles', () => {
    let testApp: TestApp;
    let agent: Jar;

    before(async () => {
        testApp = await createTestApp([{ token: AUTOROLES_STORE, value: new MemoryAutoRoles() }, { token: ROLE_MENU_STORE, value: new MemoryMenus() }]);
        agent = new Jar(testApp.dispatch);
        await loginAgent(agent);
    });

    after(async () => {
        await testApp.app.close();
    });

    test('exige sesión y acceso al servidor', async () => {
        assert.equal((await new Jar(testApp.dispatch).request({ url: '/api/guilds/g1/auto-roles' })).statusCode, 401);
        assert.equal((await agent.request({ url: '/api/guilds/g2/role-menus' })).statusCode, 403);
    });

    test('autoroles: valores por defecto, guardado y validación', async () => {
        const initial = (await agent.request({ url: '/api/guilds/g1/auto-roles' })).json() as { config: { enabled: boolean; rules: unknown[] }; scheduled: number };
        assert.equal(initial.config.enabled, false);
        assert.equal(initial.scheduled, 2);
        const saved = await agent.request({
            method: 'PUT', url: '/api/guilds/g1/auto-roles',
            payload: { enabled: true, rules: [{ id: 'abcd1234', roleId: ROLE, target: 'humans', delayMinutes: 10 }] },
        });
        assert.equal(saved.statusCode, 200, saved.body);
        assert.equal((saved.json() as { config: { rules: unknown[] } }).config.rules.length, 1);
        const bad = await agent.request({ method: 'PUT', url: '/api/guilds/g1/auto-roles', payload: { rules: [{ id: 'abcd1234', roleId: 'x' }] } });
        assert.equal(bad.statusCode, 400);
        const tooLong = await agent.request({ method: 'PUT', url: '/api/guilds/g1/auto-roles', payload: { rules: [{ id: 'abcd1234', roleId: ROLE, delayMinutes: 99999 }] } });
        assert.equal(tooLong.statusCode, 400);
    });

    test('menús: CRUD, publicación y validación', async () => {
        const created = await agent.request({ method: 'POST', url: '/api/guilds/g1/role-menus', payload: menuBody() });
        assert.equal(created.statusCode, 201, created.body);
        const id = (created.json() as { id: number }).id;
        const list = (await agent.request({ url: '/api/guilds/g1/role-menus' })).json() as { menus: Array<{ config: { items: unknown[] } | null }> };
        assert.equal(list.menus[0]?.config?.items.length, 2);

        const edited = await agent.request({ method: 'PUT', url: `/api/guilds/g1/role-menus/${id}`, payload: { ...menuBody(), name: 'Renombrado' } });
        assert.equal((edited.json() as { name: string }).name, 'Renombrado');
        assert.equal((await agent.request({ method: 'POST', url: `/api/guilds/g1/role-menus/${id}/publish` })).statusCode, 200);
        assert.equal((await agent.request({ method: 'DELETE', url: `/api/guilds/g1/role-menus/${id}` })).statusCode, 200);
        assert.equal((await agent.request({ method: 'DELETE', url: `/api/guilds/g1/role-menus/${id}` })).statusCode, 404);

        assert.equal((await agent.request({ method: 'POST', url: '/api/guilds/g1/role-menus', payload: menuBody({ items: [] }) })).statusCode, 400);
        const dup = menuBody({ items: [{ roleId: ROLE, label: 'a' }, { roleId: ROLE, label: 'b' }] });
        assert.equal((await agent.request({ method: 'POST', url: '/api/guilds/g1/role-menus', payload: dup })).statusCode, 400);
    });
});
