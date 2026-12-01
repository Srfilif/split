import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { GUILD_PURGE_EXEMPT_MODELS, GUILD_SCOPED_MODELS, purgeDate } from '../src/retention/purge-guild.js';

const lowerFirst = (name: string): string => name.charAt(0).toLowerCase() + name.slice(1);

describe('cobertura del borrado de datos', () => {
    const models = Prisma.dmmf.datamodel.models;
    const withGuild = models.filter((model) => model.fields.some((field) => field.name === 'guildId'));

    test('hay modelos con guildId (la prueba no es vacía)', () => {
        assert.ok(withGuild.length > 30);
    });

    test('todo modelo con guildId está en la lista de borrado o está exento a propósito', () => {
        const covered = new Set<string>([...GUILD_SCOPED_MODELS]);
        const exempt = new Set<string>(GUILD_PURGE_EXEMPT_MODELS);
        const missing = withGuild.filter((model) => !covered.has(lowerFirst(model.name)) && !exempt.has(model.name)).map((model) => model.name);
        assert.deepEqual(missing, [], `Modelos con guildId que no se borran al quitar el bot: ${missing.join(', ')}`);
    });

    test('la lista no contiene modelos inexistentes ni duplicados', () => {
        const names = new Set(models.map((model) => lowerFirst(model.name)));
        const unknown = GUILD_SCOPED_MODELS.filter((model) => !names.has(model));
        assert.deepEqual(unknown, []);
        assert.equal(new Set(GUILD_SCOPED_MODELS).size, GUILD_SCOPED_MODELS.length);
    });

    test('las tablas hijas sin guildId caen por cascada desde un padre que sí se borra', () => {
        const covered = new Set<string>([...GUILD_SCOPED_MODELS]);
        const orphans: string[] = [];
        for (const model of models) {
            if (model.fields.some((field) => field.name === 'guildId')) continue;
            const parents = model.fields.filter((field) => field.relationName && field.relationFromFields && field.relationFromFields.length > 0);
            // Sin relación con un padre del servidor, es global (p. ej. estadísticas de usuario): se revisa a mano.
            const cascading = parents.filter((field) => field.relationOnDelete === 'Cascade' && covered.has(lowerFirst(field.type)));
            if (cascading.length === 0 && parents.length > 0) orphans.push(model.name);
        }
        assert.deepEqual(orphans, [], `Hijas sin cascada hacia un padre borrado: ${orphans.join(', ')}`);
    });
});

describe('purgeDate', () => {
    test('suma los días de gracia y nunca va hacia atrás', () => {
        const now = new Date('2026-12-01T00:00:00Z');
        assert.equal(purgeDate(now, 30).toISOString(), '2026-12-31T00:00:00.000Z');
        assert.equal(purgeDate(now, -5).getTime(), now.getTime());
    });
});
