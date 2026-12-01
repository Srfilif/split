import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
    AddPanelRoleUseCase,
    CreateCustomCommandUseCase,
    CreatePanelUseCase,
    CustomCommandFinder,
    DeleteCustomCommandUseCase,
    ReactionRoleFinder,
    RespondToMessageUseCase,
    ResolveRoleToggleUseCase,
    buildCustomId,
} from '@split/core';
import type {
    CustomCommandData,
    CustomCommandRepository,
    NewReactionRolePanel,
    ReactionRoleItemData,
    ReactionRolePanelData,
    ReactionRolePanelRepository,
} from '@split/core';
import reactionRoleService, { buildPanelMessage } from '../src/services/reactionRoleService.js';
import customCommandService from '../src/services/customCommandService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

class MemoryPanels implements ReactionRolePanelRepository {
    public rows = new Map<number, ReactionRolePanelData>();
    private seq = 0;
    public async create(data: NewReactionRolePanel) {
        const panel: ReactionRolePanelData = { id: ++this.seq, messageId: null, items: [], ...data };
        this.rows.set(panel.id, panel);
        return panel;
    }
    public async findById(guildId: string, id: number) {
        const p = this.rows.get(id);
        return p && p.guildId === guildId ? p : null;
    }
    public async listByGuild(guildId: string) {
        return [...this.rows.values()].filter((p) => p.guildId === guildId);
    }
    public async addItem(panelId: number, item: ReactionRoleItemData) {
        this.rows.get(panelId)?.items.push(item);
    }
    public async removeItem() {
        return false;
    }
    public async setMessageId() {}
    public async delete() {
        return false;
    }
}

function panelsModule(repo: MemoryPanels): any {
    return {
        createPanel: new CreatePanelUseCase(repo),
        addRole: new AddPanelRoleUseCase(repo),
        resolveToggle: new ResolveRoleToggleUseCase(repo),
        finder: new ReactionRoleFinder(repo),
    };
}

/** Doble mínimo de ButtonInteraction en un servidor cacheado. */
function fakeButton(customId: string, memberRoles: string[], role: any) {
    const calls = { added: [] as string[], removed: [] as string[], replies: [] as any[] };
    const interaction: any = {
        customId,
        guildId: 'g1',
        inCachedGuild: () => true,
        guild: { roles: { cache: new Map(role ? [[role.id, role]] : []) } },
        member: {
            roles: {
                cache: new Map(memberRoles.map((id) => [id, {}])),
                add: async (r: any) => calls.added.push(r.id),
                remove: async (r: any) => calls.removed.push(r.id),
            },
        },
        reply: async (payload: any) => calls.replies.push(payload),
    };
    return { interaction, calls };
}

describe('reaction roles (capa Discord)', () => {
    afterEach(() => reactionRoleService.useModule(null));

    test('buildPanelMessage crea un botón por rol, agrupados de 5 en 5, con customId rr:', () => {
        const items = Array.from({ length: 7 }, (_, i) => ({ roleId: String(100 + i), label: `R${i}`, emoji: null }));
        const message = buildPanelMessage({ id: 3, guildId: 'g1', channelId: 'c1', messageId: null, title: 'T', description: null, items });
        assert.equal(message.components.length, 2);
        assert.equal(message.components[0]?.components.length, 5);
        assert.equal(message.components[1]?.components.length, 2);
        const first = message.components[0]?.components[0]?.toJSON() as { custom_id: string };
        assert.equal(first.custom_id, buildCustomId(3, '100'));
    });

    test('un botón añade el rol si no lo tiene y lo quita si lo tiene', async () => {
        const repo = new MemoryPanels();
        const panel = await new CreatePanelUseCase(repo).execute({ guildId: 'g1', channelId: 'c1', title: 'T' });
        await new AddPanelRoleUseCase(repo).execute({ guildId: 'g1', panelId: panel.id, roleId: '55', label: 'A' });
        reactionRoleService.useModule(panelsModule(repo));
        const role = { id: '55', name: 'Gamer', managed: false, editable: true };

        const add = fakeButton(buildCustomId(panel.id, '55'), [], role);
        assert.equal(await reactionRoleService.handleButton(add.interaction), true);
        assert.deepEqual(add.calls.added, ['55']);

        const remove = fakeButton(buildCustomId(panel.id, '55'), ['55'], role);
        await reactionRoleService.handleButton(remove.interaction);
        assert.deepEqual(remove.calls.removed, ['55']);
    });

    test('rechaza roles que el bot no puede gestionar y botones de otros sistemas', async () => {
        const repo = new MemoryPanels();
        const panel = await new CreatePanelUseCase(repo).execute({ guildId: 'g1', channelId: 'c1', title: 'T' });
        await new AddPanelRoleUseCase(repo).execute({ guildId: 'g1', panelId: panel.id, roleId: '55', label: 'A' });
        reactionRoleService.useModule(panelsModule(repo));

        const locked = fakeButton(buildCustomId(panel.id, '55'), [], { id: '55', name: 'Admin', managed: false, editable: false });
        await reactionRoleService.handleButton(locked.interaction);
        assert.deepEqual(locked.calls.added, []);
        assert.match(locked.calls.replies[0].content, /No puedo gestionar/);

        const foreign = fakeButton('giveaway_join_1', [], null);
        assert.equal(await reactionRoleService.handleButton(foreign.interaction), false);
        assert.equal(foreign.calls.replies.length, 0);
    });
});

class MemoryCommands implements CustomCommandRepository {
    public rows: CustomCommandData[] = [];
    public async create(data: Omit<CustomCommandData, 'id'>) {
        const row = { id: this.rows.length + 1, ...data };
        this.rows.push(row);
        return row;
    }
    public async find(guildId: string, name: string) {
        return this.rows.find((r) => r.guildId === guildId && r.name === name) ?? null;
    }
    public async list(guildId: string) {
        return this.rows.filter((r) => r.guildId === guildId);
    }
    public async count(guildId: string) {
        return (await this.list(guildId)).length;
    }
    public async delete() {
        return false;
    }
}

function fakeMessage(content: string, sent: any[]): any {
    return {
        content,
        guildId: 'g1',
        inGuild: () => true,
        author: { id: '7', username: 'ana' },
        guild: { name: 'Mi Server' },
        channel: { send: async (payload: any) => sent.push(payload) },
    };
}

describe('comandos personalizados (capa Discord)', () => {
    afterEach(() => customCommandService.useModule(null));

    test('responde sin menciones masivas y con variables', async () => {
        const repo = new MemoryCommands();
        await new CreateCustomCommandUseCase(repo).execute({
            guildId: 'g1',
            createdBy: 'u',
            name: 'hola',
            response: 'Hola {user} en {server} @everyone',
        });
        customCommandService.useModule({
            create: new CreateCustomCommandUseCase(repo),
            remove: new DeleteCustomCommandUseCase(repo),
            respond: new RespondToMessageUseCase(repo),
            finder: new CustomCommandFinder(repo),
        } as any);

        const sent: any[] = [];
        assert.equal(await customCommandService.handleMessage(fakeMessage('!hola', sent)), true);
        assert.equal(sent[0].content, 'Hola <@7> en Mi Server @everyone');
        assert.deepEqual(sent[0].allowedMentions, { parse: [], users: ['7'] });
    });

    test('ignora mensajes sin prefijo o con comandos desconocidos', async () => {
        const repo = new MemoryCommands();
        customCommandService.useModule({ respond: new RespondToMessageUseCase(repo) } as any);
        const sent: any[] = [];
        assert.equal(await customCommandService.handleMessage(fakeMessage('hola', sent)), false);
        assert.equal(await customCommandService.handleMessage(fakeMessage('!nada', sent)), false);
        assert.equal(sent.length, 0);
    });
});
