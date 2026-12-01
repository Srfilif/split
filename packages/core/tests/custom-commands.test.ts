import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { CustomCommandData, CustomCommandRepository } from '../src/custom-commands/domain/ports.js';
import {
    MAX_COMMANDS_PER_GUILD,
    MAX_RESPONSE_LENGTH,
    extractTrigger,
    normalizeName,
    renderResponse,
} from '../src/custom-commands/domain/rules.js';
import {
    CreateCustomCommandUseCase,
    DeleteCustomCommandUseCase,
    RespondToMessageUseCase,
} from '../src/custom-commands/application/custom-command-use-cases.js';

class FakeCommands implements CustomCommandRepository {
    public rows: CustomCommandData[] = [];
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
        return this.rows.filter((r) => r.guildId === guildId).length;
    }
    public async delete(guildId: string, name: string): Promise<boolean> {
        const before = this.rows.length;
        this.rows = this.rows.filter((r) => !(r.guildId === guildId && r.name === name));
        return this.rows.length < before;
    }
}

const ctx = { user: '<@1>', username: 'ana', server: 'Mi Server' };

describe('reglas de comandos personalizados', () => {
    test('normalizeName limpia, valida y rechaza reservados', () => {
        assert.deepEqual(normalizeName(' !Saludo '), { ok: true, name: 'saludo' });
        assert.deepEqual(normalizeName('con espacios'), { ok: false, error: 'INVALID_NAME' });
        assert.deepEqual(normalizeName(''), { ok: false, error: 'INVALID_NAME' });
        assert.deepEqual(normalizeName('help'), { ok: false, error: 'RESERVED_NAME' });
    });

    test('extractTrigger solo reconoce el prefijo y un nombre válido', () => {
        assert.equal(extractTrigger('!Saludo a todos'), 'saludo');
        assert.equal(extractTrigger('hola !saludo'), null);
        assert.equal(extractTrigger('!'), null);
        assert.equal(extractTrigger('!@everyone'), null);
    });

    test('renderResponse sustituye variables conocidas y deja las desconocidas', () => {
        assert.equal(renderResponse('Hola {user} ({username}) en {server} {otra}', ctx), 'Hola <@1> (ana) en Mi Server {otra}');
    });
});

describe('casos de uso de comandos personalizados', () => {
    test('crear: valida respuesta, duplicados y límite por servidor', async () => {
        const repo = new FakeCommands();
        const create = new CreateCustomCommandUseCase(repo);
        const base = { guildId: 'g1', createdBy: 'u1' };

        const ok = await create.execute({ ...base, name: 'Saludo', response: '  Hola  ' });
        assert.equal(ok.ok && ok.value.response, 'Hola');
        assert.deepEqual(await create.execute({ ...base, name: 'saludo', response: 'x' }), { ok: false, error: 'ALREADY_EXISTS' });
        assert.deepEqual(await create.execute({ ...base, name: 'otro', response: '   ' }), { ok: false, error: 'EMPTY_RESPONSE' });
        assert.deepEqual(await create.execute({ ...base, name: 'otro', response: 'x'.repeat(MAX_RESPONSE_LENGTH + 1) }), {
            ok: false,
            error: 'RESPONSE_TOO_LONG',
        });
        // Otro servidor puede reutilizar el nombre.
        assert.equal((await create.execute({ guildId: 'g2', createdBy: 'u1', name: 'saludo', response: 'hey' })).ok, true);

        for (let i = 1; i < MAX_COMMANDS_PER_GUILD; i++) await create.execute({ ...base, name: `c${i}`, response: 'r' });
        assert.deepEqual(await create.execute({ ...base, name: 'extra', response: 'r' }), { ok: false, error: 'LIMIT_REACHED' });
    });

    test('responder: solo comandos del servidor, con variables renderizadas', async () => {
        const repo = new FakeCommands();
        await new CreateCustomCommandUseCase(repo).execute({ guildId: 'g1', createdBy: 'u', name: 'hola', response: 'Hola {user}!' });
        const respond = new RespondToMessageUseCase(repo);
        assert.equal(await respond.execute({ guildId: 'g1', content: '!hola', context: ctx }), 'Hola <@1>!');
        assert.equal(await respond.execute({ guildId: 'g2', content: '!hola', context: ctx }), null);
        assert.equal(await respond.execute({ guildId: 'g1', content: '!nada', context: ctx }), null);
        assert.equal(await respond.execute({ guildId: 'g1', content: 'hola', context: ctx }), null);
    });

    test('eliminar: borra y luego NOT_FOUND', async () => {
        const repo = new FakeCommands();
        await new CreateCustomCommandUseCase(repo).execute({ guildId: 'g1', createdBy: 'u', name: 'hola', response: 'x' });
        const del = new DeleteCustomCommandUseCase(repo);
        assert.deepEqual(await del.execute({ guildId: 'g1', name: '!Hola' }), { ok: true, value: 'hola' });
        assert.deepEqual(await del.execute({ guildId: 'g1', name: 'hola' }), { ok: false, error: 'NOT_FOUND' });
    });
});
