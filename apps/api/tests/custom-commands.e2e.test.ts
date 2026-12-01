process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
    CreateCustomCommandUseCase,
    CustomCommandFinder,
    DeleteCustomCommandUseCase,
    RespondToMessageUseCase,
} from '@split/core';
import type { CustomCommandData, CustomCommandRepository, CustomCommandsModule } from '@split/core';
import { CUSTOM_COMMANDS } from '../src/guilds/custom-commands/custom-commands.controller.js';
import { REACTION_ROLES } from '../src/guilds/reaction-roles/reaction-roles.controller.js';
import { Jar, createTestApp, loginAgent } from './e2e-setup.js';
import type { TestApp } from './e2e-setup.js';

class MemoryCommands implements CustomCommandRepository {
    private rows: CustomCommandData[] = [];
    private seq = 0;
    public async create(data: Omit<CustomCommandData, 'id'>): Promise<CustomCommandData> {
        const row = { id: ++this.seq, ...data };
        this.rows.push(row);
        return row;
    }
    public async find(guildId: string, name: string): Promise<CustomCommandData | null> {
        return this.rows.find((r) => r.guildId === guildId && r.name === name) ?? null;
    }
    public async list(guildId: string): Promise<CustomCommandData[]> {
        return this.rows.filter((r) => r.guildId === guildId);
    }
    public async count(guildId: string): Promise<number> {
        return (await this.list(guildId)).length;
    }
    public async delete(guildId: string, name: string): Promise<boolean> {
        const before = this.rows.length;
        this.rows = this.rows.filter((r) => !(r.guildId === guildId && r.name === name));
        return this.rows.length < before;
    }
}

function fakeModule(): CustomCommandsModule {
    const commands = new MemoryCommands();
    return {
        create: new CreateCustomCommandUseCase(commands),
        remove: new DeleteCustomCommandUseCase(commands),
        respond: new RespondToMessageUseCase(commands),
        finder: new CustomCommandFinder(commands),
        commands,
    } as unknown as CustomCommandsModule;
}

describe('API e2e comandos personalizados', () => {
    let testApp: TestApp;
    let agent: Jar;

    before(async () => {
        const panelsFinder = {
            list: async (guildId: string) => [
                { id: 1, guildId, channelId: 'c1', messageId: 'm1', title: 'Roles', description: null, items: [{ roleId: '55', label: 'Gamer', emoji: null }] },
            ],
        };
        testApp = await createTestApp([
            { token: CUSTOM_COMMANDS, value: fakeModule() },
            { token: REACTION_ROLES, value: { finder: panelsFinder } },
        ]);
        agent = new Jar(testApp.dispatch);
        await loginAgent(agent);
    });

    after(async () => {
        await testApp.app.close();
    });

    test('exige sesión', async () => {
        const anon = new Jar(testApp.dispatch);
        const res = await anon.request({ url: '/api/guilds/g1/custom-commands' });
        assert.equal(res.statusCode, 401);
    });

    test('CRUD completo en un servidor gestionable', async () => {
        const empty = await agent.request({ url: '/api/guilds/g1/custom-commands' });
        assert.equal(empty.statusCode, 200);
        assert.deepEqual(JSON.parse(empty.body).commands, []);

        const created = await agent.request({
            method: 'POST',
            url: '/api/guilds/g1/custom-commands',
            payload: { name: '!Saludo', response: 'Hola {user}' },
        });
        assert.equal(created.statusCode, 201);
        assert.equal(JSON.parse(created.body).name, 'saludo');

        const dup = await agent.request({
            method: 'POST',
            url: '/api/guilds/g1/custom-commands',
            payload: { name: 'saludo', response: 'otra' },
        });
        assert.equal(dup.statusCode, 400);

        const list = await agent.request({ url: '/api/guilds/g1/custom-commands' });
        assert.equal(JSON.parse(list.body).commands.length, 1);

        const del = await agent.request({ method: 'DELETE', url: '/api/guilds/g1/custom-commands/saludo' });
        assert.equal(del.statusCode, 200);
        const again = await agent.request({ method: 'DELETE', url: '/api/guilds/g1/custom-commands/saludo' });
        assert.equal(again.statusCode, 404);
    });

    test('valida el cuerpo y respeta el permiso de gestión del servidor', async () => {
        const bad = await agent.request({ method: 'POST', url: '/api/guilds/g1/custom-commands', payload: { name: '' } });
        assert.equal(bad.statusCode, 400);
        const forbidden = await agent.request({ url: '/api/guilds/g2/custom-commands' });
        assert.equal(forbidden.statusCode, 403);
    });

    test('reaction roles: lista paneles sin exponer el guildId y exige gestión del servidor', async () => {
        const ok = await agent.request({ url: '/api/guilds/g1/reaction-roles' });
        assert.equal(ok.statusCode, 200);
        const body = JSON.parse(ok.body);
        assert.equal(body.panels[0].title, 'Roles');
        assert.equal('guildId' in body.panels[0], false);
        const forbidden = await agent.request({ url: '/api/guilds/g2/reaction-roles' });
        assert.equal(forbidden.statusCode, 403);
    });
});
