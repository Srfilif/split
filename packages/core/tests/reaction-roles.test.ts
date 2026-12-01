import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type {
    NewReactionRolePanel,
    ReactionRoleItemData,
    ReactionRolePanelData,
    ReactionRolePanelRepository,
} from '../src/reaction-roles/domain/ports.js';
import { MAX_ITEMS_PER_PANEL, buildCustomId, decideToggle, parseCustomId } from '../src/reaction-roles/domain/rules.js';
import {
    AddPanelRoleUseCase,
    CreatePanelUseCase,
    DeletePanelUseCase,
    RemovePanelRoleUseCase,
    ResolveRoleToggleUseCase,
} from '../src/reaction-roles/application/reaction-role-use-cases.js';

class FakePanels implements ReactionRolePanelRepository {
    public rows = new Map<number, ReactionRolePanelData>();
    private seq = 0;

    public async create(data: NewReactionRolePanel): Promise<ReactionRolePanelData> {
        const panel: ReactionRolePanelData = { id: ++this.seq, messageId: null, items: [], ...data };
        this.rows.set(panel.id, panel);
        return panel;
    }
    public async findById(guildId: string, id: number): Promise<ReactionRolePanelData | null> {
        const p = this.rows.get(id);
        return p && p.guildId === guildId ? { ...p, items: [...p.items] } : null;
    }
    public async listByGuild(guildId: string): Promise<ReactionRolePanelData[]> {
        return [...this.rows.values()].filter((p) => p.guildId === guildId);
    }
    public async addItem(panelId: number, item: ReactionRoleItemData): Promise<void> {
        this.rows.get(panelId)?.items.push(item);
    }
    public async removeItem(panelId: number, roleId: string): Promise<boolean> {
        const p = this.rows.get(panelId);
        if (!p) return false;
        const before = p.items.length;
        p.items = p.items.filter((i) => i.roleId !== roleId);
        return p.items.length < before;
    }
    public async setMessageId(panelId: number, messageId: string): Promise<void> {
        const p = this.rows.get(panelId);
        if (p) p.messageId = messageId;
    }
    public async delete(guildId: string, id: number): Promise<boolean> {
        return this.rows.get(id)?.guildId === guildId && this.rows.delete(id);
    }
}

describe('reglas de reaction roles', () => {
    test('decideToggle añade o quita según el rol actual', () => {
        assert.equal(decideToggle(['a'], 'a'), 'remove');
        assert.equal(decideToggle(['a'], 'b'), 'add');
    });

    test('customId ida y vuelta; rechaza formatos ajenos', () => {
        assert.deepEqual(parseCustomId(buildCustomId(7, '123456')), { panelId: 7, roleId: '123456' });
        assert.equal(parseCustomId('giveaway_join_1'), null);
        assert.equal(parseCustomId('rr:x:1'), null);
    });
});

describe('casos de uso de reaction roles', () => {
    test('crear panel, añadir/quitar roles, límites y aislamiento por servidor', async () => {
        const repo = new FakePanels();
        const panel = await new CreatePanelUseCase(repo).execute({ guildId: 'g1', channelId: 'c1', title: 'Roles' });
        const add = new AddPanelRoleUseCase(repo);

        const first = await add.execute({ guildId: 'g1', panelId: panel.id, roleId: '1', label: 'Gamer' });
        assert.equal(first.ok && first.value.items.length, 1);
        assert.deepEqual(await add.execute({ guildId: 'g1', panelId: panel.id, roleId: '1', label: 'x' }), {
            ok: false,
            error: 'ROLE_ALREADY_IN_PANEL',
        });
        assert.deepEqual(await add.execute({ guildId: 'g2', panelId: panel.id, roleId: '2', label: 'x' }), {
            ok: false,
            error: 'PANEL_NOT_FOUND',
        });

        for (let i = 2; i <= MAX_ITEMS_PER_PANEL; i++) {
            await add.execute({ guildId: 'g1', panelId: panel.id, roleId: String(i), label: 'r' });
        }
        assert.deepEqual(await add.execute({ guildId: 'g1', panelId: panel.id, roleId: '999', label: 'r' }), {
            ok: false,
            error: 'PANEL_FULL',
        });

        const remove = new RemovePanelRoleUseCase(repo);
        assert.equal((await remove.execute({ guildId: 'g1', panelId: panel.id, roleId: '1' })).ok, true);
        assert.deepEqual(await remove.execute({ guildId: 'g1', panelId: panel.id, roleId: '1' }), {
            ok: false,
            error: 'ROLE_NOT_IN_PANEL',
        });
    });

    test('ResolveRoleToggle solo actúa sobre roles del panel', async () => {
        const repo = new FakePanels();
        const panel = await new CreatePanelUseCase(repo).execute({ guildId: 'g1', channelId: 'c1', title: 'T' });
        await new AddPanelRoleUseCase(repo).execute({ guildId: 'g1', panelId: panel.id, roleId: '10', label: 'A' });
        const resolve = new ResolveRoleToggleUseCase(repo);
        const base = { guildId: 'g1', panelId: panel.id };
        assert.deepEqual(await resolve.execute({ ...base, roleId: '10', memberRoleIds: [] }), { ok: true, value: 'add' });
        assert.deepEqual(await resolve.execute({ ...base, roleId: '10', memberRoleIds: ['10'] }), { ok: true, value: 'remove' });
        assert.deepEqual(await resolve.execute({ ...base, roleId: '77', memberRoleIds: [] }), {
            ok: false,
            error: 'ROLE_NOT_IN_PANEL',
        });
    });

    test('DeletePanel borra y falla si no existe', async () => {
        const repo = new FakePanels();
        const panel = await new CreatePanelUseCase(repo).execute({ guildId: 'g1', channelId: 'c1', title: 'T' });
        const del = new DeletePanelUseCase(repo);
        assert.equal((await del.execute({ guildId: 'g1', panelId: panel.id })).ok, true);
        assert.deepEqual(await del.execute({ guildId: 'g1', panelId: panel.id }), { ok: false, error: 'PANEL_NOT_FOUND' });
    });
});
