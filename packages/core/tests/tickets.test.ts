import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChannelName, isTicketStaff } from '../src/tickets/domain/ticket-rules.js';
import { renderTranscriptHtml, transcriptFilename } from '../src/tickets/domain/transcript.js';
import type { TicketData, TicketRepository } from '../src/tickets/domain/ports.js';
import {
    ClaimTicketUseCase,
    CloseTicketUseCase,
    CreateTicketRecordUseCase,
    PrepareTicketUseCase,
} from '../src/tickets/application/ticket-commands.js';
import type { TicketSettingsData, TicketSettingsStore } from '../src/settings/tickets.store.js';

const SETTINGS: TicketSettingsData = {
    enabled: true, panelChannelId: null, categoryId: null, transcriptChannelId: null,
    supportRoleId: null, panelTitle: 'T', panelDescription: 'D', buttonText: 'B',
};

function ticket(overrides: Partial<TicketData> = {}): TicketData {
    return {
        id: 1, guildId: 'g1', settingsId: 1, ticketNumber: 7, channelId: 'c1', userId: 'u1',
        reason: 'ayuda', status: 'OPEN', claimedBy: null, claimedAt: null, closedBy: null,
        closeReason: null, closedAt: null, createdAt: new Date(0), panelId: null, answers: null,
        ...overrides,
    };
}

class FakeTickets implements TicketRepository {
    public readonly rows = new Map<number, TicketData>();
    public counter = 41;
    public nextCalls = 0;
    private nextId = 100;

    public async nextTicketNumber(): Promise<number> {
        this.nextCalls += 1;
        this.counter += 1;
        return this.counter;
    }

    public async createTicket(data: { guildId: string; ticketNumber: number; channelId: string; userId: string; reason: string }): Promise<TicketData> {
        const created = ticket({ ...data, id: this.nextId });
        this.nextId += 1;
        this.rows.set(created.id, created);
        return { ...created };
    }

    public async getOpenTicketByUser(guildId: string, userId: string): Promise<TicketData | null> {
        for (const row of this.rows.values()) {
            if (row.guildId === guildId && row.userId === userId && row.status !== 'CLOSED') return { ...row };
        }
        return null;
    }

    public async countOpenByUserAndPanel(guildId: string, userId: string, panelId: number): Promise<number> {
        return [...this.rows.values()].filter(
            (row) => row.guildId === guildId && row.userId === userId && row.panelId === panelId && row.status !== 'CLOSED',
        ).length;
    }

    public async listOpenByUser(guildId: string, userId: string): Promise<TicketData[]> {
        return [...this.rows.values()].filter((row) => row.guildId === guildId && row.userId === userId && row.status !== 'CLOSED');
    }

    public async reopenTicket(channelId: string): Promise<TicketData> {
        const row = [...this.rows.values()].find((entry) => entry.channelId === channelId);
        if (!row) throw new Error('missing');
        row.status = 'OPEN';
        row.closedAt = null;
        return { ...row };
    }

    public async getTicketByChannel(channelId: string): Promise<TicketData | null> {
        for (const row of this.rows.values()) {
            if (row.channelId === channelId) return { ...row };
        }
        return null;
    }

    public async getOpenTickets(guildId: string): Promise<TicketData[]> {
        return [...this.rows.values()].filter((row) => row.guildId === guildId && row.status !== 'CLOSED');
    }

    public async claimTicket(channelId: string, staffId: string): Promise<TicketData> {
        const row = [...this.rows.values()].find((entry) => entry.channelId === channelId);
        if (!row) throw new Error('missing');
        row.claimedBy = staffId;
        row.claimedAt = new Date(2);
        row.status = 'CLAIMED';
        return { ...row };
    }

    public async closeTicket(channelId: string, closedBy: string, closeReason: string): Promise<TicketData> {
        const row = [...this.rows.values()].find((entry) => entry.channelId === channelId);
        if (!row) throw new Error('missing');
        row.closedBy = closedBy;
        row.closeReason = closeReason;
        row.closedAt = new Date(3);
        row.status = 'CLOSED';
        return { ...row };
    }
}

class FakeSettings implements TicketSettingsStore {
    public settings: TicketSettingsData = { ...SETTINGS };

    public async getSettings(): Promise<TicketSettingsData> {
        return { ...this.settings };
    }

    public async updateSettings(): Promise<void> {}

    public async countOpen(): Promise<number> {
        return 0;
    }
}

describe('ticket-rules', () => {
    test('buildChannelName sanitiza, recorta y rellena', () => {
        assert.equal(buildChannelName(7, 'SrFilif'), 'ticket-0007-srfilif');
        assert.equal(buildChannelName(42, 'User Name!99'), 'ticket-0042-username99');
        assert.equal(buildChannelName(1, '!!!'), 'ticket-0001-user');
        assert.equal(buildChannelName(1, 'a'.repeat(30)).length, 'ticket-0001-'.length + 20);
    });

    test('isTicketStaff: permisos, rol o nada', () => {
        assert.equal(isTicketStaff({ hasManageGuild: true, hasManageMessages: false, supportRoleId: null, memberRoleIds: [] }), true);
        assert.equal(isTicketStaff({ hasManageGuild: false, hasManageMessages: true, supportRoleId: null, memberRoleIds: [] }), true);
        assert.equal(isTicketStaff({ hasManageGuild: false, hasManageMessages: false, supportRoleId: 'r1', memberRoleIds: ['r1'] }), true);
        assert.equal(isTicketStaff({ hasManageGuild: false, hasManageMessages: false, supportRoleId: 'r1', memberRoleIds: ['r2'] }), false);
        assert.equal(isTicketStaff({ hasManageGuild: false, hasManageMessages: false, supportRoleId: null, memberRoleIds: null }), false);
    });
});

describe('PrepareTicketUseCase', () => {
    test('desactivado no consume número; duplicado devuelve canal; ok prepara', async () => {
        const tickets = new FakeTickets();
        const settings = new FakeSettings();
        settings.settings.enabled = false;
        const useCase = new PrepareTicketUseCase(settings, tickets);
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', userId: 'u1', username: 'Ana', reasonRaw: 'x' }),
            { ready: false, error: 'DISABLED' },
        );
        assert.equal(tickets.nextCalls, 0);

        settings.settings.enabled = true;
        tickets.rows.set(1, ticket({ id: 1, channelId: 'c9' }));
        assert.deepEqual(
            await useCase.execute({ guildId: 'g1', userId: 'u1', username: 'Ana', reasonRaw: 'x' }),
            { ready: false, error: 'ALREADY_OPEN', channelId: 'c9' },
        );
        assert.equal(tickets.nextCalls, 0);

        const ok = await useCase.execute({ guildId: 'g1', userId: 'u2', username: 'Bob!', reasonRaw: '  help ' });
        if (!ok.ready) throw new Error('debió preparar');
        assert.equal(ok.ticketNumber, 42);
        assert.equal(ok.channelName, 'ticket-0042-bob');
        assert.equal(ok.reason, 'help');
        assert.equal(ok.settings.panelTitle, 'T');
    });
});

describe('CreateTicketRecordUseCase', () => {
    test('delega la creación al repo', async () => {
        const tickets = new FakeTickets();
        const useCase = new CreateTicketRecordUseCase(tickets);
        const created = await useCase.execute({ guildId: 'g1', ticketNumber: 3, channelId: 'c3', userId: 'u3', reason: 'r' });
        assert.equal(created.ticketNumber, 3);
        assert.equal(created.channelId, 'c3');
    });
});

describe('ClaimTicketUseCase y CloseTicketUseCase', () => {
    test('claim: cerrado, permisos, duplicado y feliz', async () => {
        const tickets = new FakeTickets();
        tickets.rows.set(1, ticket({ id: 1, channelId: 'c1' }));
        tickets.rows.set(2, ticket({ id: 2, channelId: 'c2', status: 'CLOSED' }));
        const useCase = new ClaimTicketUseCase(tickets);
        assert.deepEqual(await useCase.execute({ channelId: 'nope', userId: 's1', isStaff: true }), { claimed: false, error: 'CLOSED' });
        assert.deepEqual(await useCase.execute({ channelId: 'c2', userId: 's1', isStaff: true }), { claimed: false, error: 'CLOSED' });
        assert.deepEqual(await useCase.execute({ channelId: 'c1', userId: 's1', isStaff: false }), { claimed: false, error: 'NOT_STAFF' });
        const ok = await useCase.execute({ channelId: 'c1', userId: 's1', isStaff: true });
        if (!ok.claimed) throw new Error('debió reclamar');
        assert.equal(ok.ticket.claimedBy, 's1');
        assert.deepEqual(await useCase.execute({ channelId: 'c1', userId: 's1', isStaff: true }), { claimed: false, error: 'ALREADY_CLAIMED' });
    });

    test('close: creador o staff; cerrado o ajeno se rechaza', async () => {
        const tickets = new FakeTickets();
        tickets.rows.set(1, ticket({ id: 1, channelId: 'c1', userId: 'u1' }));
        const useCase = new CloseTicketUseCase(tickets, new FakeSettings());
        assert.deepEqual(
            await useCase.execute({ channelId: 'c1', closerUserId: 'u9', reason: 'x', isStaff: false }),
            { closed: false, error: 'FORBIDDEN' },
        );
        const ok = await useCase.execute({ channelId: 'c1', closerUserId: 'u1', reason: 'listo', isStaff: false });
        if (!ok.closed) throw new Error('debió cerrar');
        assert.equal(ok.ticket.status, 'CLOSED');
        assert.equal(ok.ticket.closeReason, 'listo');
        assert.deepEqual(
            await useCase.execute({ channelId: 'c1', closerUserId: 's1', reason: 'x', isStaff: true }),
            { closed: false, error: 'CLOSED' },
        );
    });
});

describe('transcript', () => {
    test('escapa HTML, saltos, adjuntos, bots y cabecera', () => {
        const html = renderTranscriptHtml({
            ticketNumber: 7,
            guildName: 'G <b>',
            channelName: 'ticket-1',
            creatorTag: 'Ana#1',
            openedAt: new Date(0),
            closeReason: 'ok & done',
            messages: [
                {
                    authorTag: 'Ana#1', authorId: 'u1', isBot: false,
                    avatarUrl: 'https://x/y.png', content: 'hola <mundo>\nsegunda',
                    createdTimestamp: 1000, attachments: [{ url: 'https://x/a.png', name: 'a "png"' }],
                },
                {
                    authorTag: 'Bot#0', authorId: 'b1', isBot: true,
                    avatarUrl: 'https://x/b.png', content: '', createdTimestamp: 2000, attachments: [],
                },
            ],
        });
        assert.ok(html.includes('&lt;mundo&gt;'));
        assert.ok(html.includes('segunda') && html.includes('<br>'));
        assert.ok(html.includes('(sin contenido de texto)'));
        assert.ok(html.includes('<span class="bot">BOT</span>'));
        assert.ok(html.includes('📎 a &quot;png&quot;'));
        assert.ok(html.includes('G &lt;b&gt;'));
        assert.ok(html.includes('Mensajes:</strong> 2'));
        assert.equal(transcriptFilename(7), 'transcript-ticket-0007.html');
    });
});
