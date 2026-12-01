process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FormData, SubmissionData } from '@split/core';
import { defaultFormConfig, formConfigSchema } from '@split/contracts';
import { FORM_STORE, csvCell } from '../src/forms/forms-admin.controller.js';
import { FORMS_DISCORD } from '../src/forms/discord-forms-gateway.js';
import type { FormsDiscordGateway } from '../src/forms/discord-forms-gateway.js';
import { Jar, createTestApp, loginAgent } from './e2e-setup.js';
import type { TestApp } from './e2e-setup.js';

class MemoryForms {
    public forms: FormData[] = [];
    public subs: SubmissionData[] = [];
    private seq = 0;

    public async list(guildId: string) {
        return this.forms.filter((form) => form.guildId === guildId).map((form) => ({ ...form, submissions: this.subs.filter((s) => s.formId === form.id).length }));
    }
    public async count(guildId: string) {
        return this.forms.filter((form) => form.guildId === guildId).length;
    }
    public async get(guildId: string, id: string) {
        const form = this.forms.find((entry) => entry.id === id && entry.guildId === guildId);
        return form ? { ...form, submissions: this.subs.filter((s) => s.formId === id).length } : null;
    }
    public async getPublic(id: string) {
        const form = this.forms.find((entry) => entry.id === id);
        return form ? { ...form, submissions: this.subs.filter((s) => s.formId === id).length } : null;
    }
    public async create(guildId: string, type: string, name: string, config: Record<string, unknown>) {
        const form: FormData = { id: `form${++this.seq}abcdef`, guildId, type, name, config, createdAt: new Date(), submissions: 0 };
        this.forms.push(form);
        return form;
    }
    public async update(guildId: string, id: string, data: { name: string; config: Record<string, unknown> }) {
        const form = this.forms.find((entry) => entry.id === id && entry.guildId === guildId);
        if (!form) return null;
        Object.assign(form, data);
        return this.get(guildId, id);
    }
    public async remove(guildId: string, id: string) {
        const before = this.forms.length;
        this.forms = this.forms.filter((form) => !(form.id === id && form.guildId === guildId));
        return this.forms.length < before;
    }
    public async createSubmission(input: { formId: string; guildId: string; userId: string | null; username: string | null; answers: Array<{ label: string; value: string }>; status: string | null }) {
        const row: SubmissionData = {
            id: ++this.seq, ...input, reviewedBy: null, messageId: null, channelId: null, postedAt: null, postError: null, createdAt: new Date(),
        };
        this.subs.push(row);
        return row;
    }
    public async lastByUser(formId: string, userId: string) {
        const mine = this.subs.filter((s) => s.formId === formId && s.userId === userId);
        const last = mine[mine.length - 1];
        return last ? { count: mine.length, lastAt: last.createdAt } : null;
    }
    public async listSubmissions(guildId: string, formId: string) {
        const rows = this.subs.filter((s) => s.guildId === guildId && s.formId === formId);
        return { rows, total: rows.length };
    }
    public async removeSubmission(guildId: string, formId: string, id: number) {
        const before = this.subs.length;
        this.subs = this.subs.filter((s) => !(s.id === id && s.guildId === guildId && s.formId === formId));
        return this.subs.length < before;
    }
}

class FakeGateway implements FormsDiscordGateway {
    public member: { isMember: boolean; roleIds: string[] } | null = { isMember: true, roleIds: [] };
    public banned: boolean | null = true;
    public async getMember() { return this.member; }
    public async isBanned() { return this.banned; }
    public async getGuild() { return { name: 'Guild Uno', icon: null }; }
}

const CHANNEL = '123456789012345678';

function config(extra: Record<string, unknown> = {}) {
    const base = defaultFormConfig('FORM');
    return formConfigSchema.parse({
        ...base,
        questions: [
            { id: 'nombre', type: 'short', label: 'Nombre', required: true, options: [] },
            { id: 'color', type: 'choice', label: 'Color', required: false, options: ['rojo', 'azul'] },
        ],
        publication: { ...base.publication, channelId: CHANNEL },
        ...extra,
    });
}

describe('API e2e formularios', () => {
    let testApp: TestApp;
    let store: MemoryForms;
    let gateway: FakeGateway;
    let admin: Jar;
    let anon: Jar;

    before(async () => {
        store = new MemoryForms();
        gateway = new FakeGateway();
        testApp = await createTestApp([{ token: FORM_STORE, value: store }, { token: FORMS_DISCORD, value: gateway }]);
        admin = new Jar(testApp.dispatch);
        anon = new Jar(testApp.dispatch);
        await loginAgent(admin);
    });

    after(async () => {
        await testApp.app.close();
    });

    async function create(guild: string, type: 'FORM' | 'BAN_APPEAL', cfg: unknown, name = 'Postulación') {
        const res = await admin.request({ method: 'POST', url: `/api/guilds/${guild}/forms`, payload: { type, name, config: cfg } });
        assert.equal(res.statusCode, 201, res.body);
        return (res.json() as { id: string }).id;
    }

    test('admin: exige acceso y hace CRUD', async () => {
        assert.equal((await anon.request({ url: '/api/guilds/g1/forms' })).statusCode, 401);
        assert.equal((await admin.request({ url: '/api/guilds/g2/forms' })).statusCode, 403);
        const id = await create('g1', 'FORM', config());
        const list = (await admin.request({ url: '/api/guilds/g1/forms' })).json() as { forms: Array<{ id: string }>; limit: number };
        assert.ok(list.forms.some((form) => form.id === id));
        const edited = await admin.request({ method: 'PUT', url: `/api/guilds/g1/forms/${id}`, payload: { type: 'FORM', name: 'Nuevo', config: config() } });
        assert.equal((edited.json() as { name: string }).name, 'Nuevo');
        assert.equal((await admin.request({ method: 'DELETE', url: `/api/guilds/g1/forms/${id}` })).statusCode, 200);
        assert.equal((await admin.request({ method: 'DELETE', url: `/api/guilds/g1/forms/${id}` })).statusCode, 404);
        const bad = await admin.request({ method: 'POST', url: '/api/guilds/g1/forms', payload: { type: 'FORM', name: 'x', config: { questions: [] } } });
        assert.equal(bad.statusCode, 400);
    });

    test('público: muestra solo lo necesario y no filtra la configuración interna', async () => {
        const id = await create('g1', 'FORM', config({ permissions: { readerRoleIds: ['222222222222222222'], managerRoleIds: [] } }));
        const res = await anon.request({ url: `/api/public/forms/${id}` });
        assert.equal(res.statusCode, 200);
        const body = res.json() as Record<string, unknown>;
        assert.equal(body.state, 'open');
        assert.equal(body.requiresLogin, false);
        assert.equal(body.viewer, null);
        assert.ok(!('publication' in body) && !('permissions' in body) && !('config' in body));
        assert.equal((await anon.request({ url: '/api/public/forms/noexiste' })).statusCode, 404);
    });

    test('un formulario abierto acepta envíos anónimos y valida las respuestas', async () => {
        const id = await create('g1', 'FORM', config());
        const ok = await anon.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'Ana', color: 'rojo' } } });
        assert.equal(ok.statusCode, 201);
        assert.equal(store.subs.at(-1)?.userId, null);
        const bad = await anon.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: '', color: 'verde' } } });
        assert.equal(bad.statusCode, 400);
        assert.equal((bad.json() as { details: { code: string } }).details.code, 'INVALID_ANSWERS');
    });

    test('el señuelo anti-bots descarta el envío sin guardarlo', async () => {
        const id = await create('g1', 'FORM', config());
        const before = store.subs.length;
        const res = await anon.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'Bot' }, website: 'http://spam' } });
        assert.equal(res.statusCode, 201);
        assert.equal(store.subs.length, before);
    });

    test('cerrado, programado y lleno rechazan el envío', async () => {
        const closed = await create('g1', 'FORM', config({ availability: { open: false, closedMessage: 'Cerrado por hoy' } }));
        assert.equal((await anon.request({ url: `/api/public/forms/${closed}` })).json<{ closedMessage: string }>().closedMessage, 'Cerrado por hoy');
        assert.equal((await anon.request({ method: 'POST', url: `/api/public/forms/${closed}/submit`, payload: { answers: { nombre: 'x' } } })).statusCode, 403);
        const full = await create('g1', 'FORM', config({ availability: { open: true, maxResponses: 1 } }));
        assert.equal((await anon.request({ method: 'POST', url: `/api/public/forms/${full}/submit`, payload: { answers: { nombre: 'a' } } })).statusCode, 201);
        assert.equal((await anon.request({ method: 'POST', url: `/api/public/forms/${full}/submit`, payload: { answers: { nombre: 'b' } } })).statusCode, 403);
    });

    test('solo miembros: exige sesión, comprueba membresía y un envío por usuario', async () => {
        const id = await create('g1', 'FORM', config({ access: { mode: 'members', oncePerUser: true } }));
        assert.equal((await anon.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'x' } } })).statusCode, 403);
        assert.equal((await anon.request({ url: `/api/public/forms/${id}` })).json<{ requiresLogin: boolean }>().requiresLogin, true);

        gateway.member = { isMember: false, roleIds: [] };
        assert.equal((await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'x' } } })).statusCode, 403);
        gateway.member = { isMember: true, roleIds: [] };
        assert.equal((await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'x' } } })).statusCode, 201);
        const again = await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'y' } } });
        assert.equal((again.json() as { details: { code: string } }).details.code, 'ALREADY_SUBMITTED');
    });

    test('restricción por rol (allow)', async () => {
        const id = await create('g1', 'FORM', config({ access: { mode: 'members', roleMode: 'allow', roleIds: ['333333333333333333'] } }));
        gateway.member = { isMember: true, roleIds: [] };
        assert.equal((await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'x' } } })).statusCode, 403);
        gateway.member = { isMember: true, roleIds: ['333333333333333333'] };
        assert.equal((await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: 'x' } } })).statusCode, 201);
    });

    test('apelación de baneo: exige sesión y que la cuenta esté baneada; queda PENDING', async () => {
        const id = await create('g1', 'BAN_APPEAL', defaultFormConfig('BAN_APPEAL') && formConfigSchema.parse({ ...defaultFormConfig('BAN_APPEAL'), publication: { channelId: CHANNEL } }), 'Apelación');
        const answers = { motivo: 'por spam', razon: 'lo siento' };
        assert.equal((await anon.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers } })).statusCode, 403);
        gateway.banned = false;
        const notBanned = await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers } });
        assert.equal((notBanned.json() as { details: { code: string } }).details.code, 'NOT_BANNED');
        gateway.banned = true;
        assert.equal((await admin.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers } })).statusCode, 201);
        assert.equal(store.subs.at(-1)?.status, 'PENDING');
    });

    test('exportación CSV neutraliza fórmulas', async () => {
        const id = await create('g1', 'FORM', config());
        await anon.request({ method: 'POST', url: `/api/public/forms/${id}/submit`, payload: { answers: { nombre: '=HYPERLINK("http://x")' } } });
        const csv = await admin.request({ url: `/api/guilds/g1/forms/${id}/export` });
        assert.equal(csv.statusCode, 200);
        assert.ok(csv.body.includes(`"'=HYPERLINK`), csv.body);
    });

    test('csvCell escapa comillas y prefijos peligrosos', () => {
        assert.equal(csvCell('a"b'), '"a""b"');
        for (const risky of ['=1+1', '+1', '-1', '@x']) assert.ok(csvCell(risky).startsWith('"\''));
    });
});
