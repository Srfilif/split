import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import _placeholders from '../src/utils/placeholders.js';
const { processPlaceholders, formatDuration, ordinal, listPlaceholders } = _placeholders;

/**
 * Mock de GuildMember con los campos que usa el motor de placeholders.
 * @param {object} overrides
 */
function makeMember(overrides: { createdAt?: Date; joinedAt?: Date; [key: string]: unknown } = {}) {
    const createdAt = overrides.createdAt ?? new Date('2020-01-01T00:00:00Z');
    const joinedAt = overrides.joinedAt ?? new Date('2024-01-01T00:00:00Z');
    const member = {
        id: '123456789012345678',
        displayName: overrides.displayName ?? 'Fili',
        joinedAt,
        user: {
            username: overrides.username ?? 'fili',
            tag: overrides.tag ?? 'fili#0001',
            bot: false,
            createdAt,
            displayAvatarURL: () => 'https://cdn.discordapp.com/avatar.png',
        },
        guild: {
            name: overrides.guildName ?? 'Mi Servidor',
            memberCount: overrides.memberCount ?? 42,
            iconURL: () => overrides.guildIcon ?? 'https://cdn.discordapp.com/icon.png',
        },
    };
    return member;
}

describe('processPlaceholders', () => {
    const fixedNow = Date.parse('2025-06-01T00:00:00Z');
    let realNow;
    test.beforeEach(() => { realNow = Date.now; Date.now = () => fixedNow; });
    test.afterEach(() => { Date.now = realNow; });

    test('placeholders básicos de usuario', () => {
        const member = makeMember();
        const out = processPlaceholders('¡Hola {user}! ({username} / {displayName} / {tag})', member);
        assert.equal(out, '¡Hola <@123456789012345678>! (fili / Fili / fili#0001)');
    });

    test('id y avatar', () => {
        const out = processPlaceholders('{id} {avatar}', makeMember());
        assert.equal(out, '123456789012345678 https://cdn.discordapp.com/avatar.png');
    });

    test('servidor y contador', () => {
        const out = processPlaceholders('Bienvenido a {guild}, eres el {memberCount}º', makeMember({ memberCount: 7 }));
        assert.equal(out, 'Bienvenido a Mi Servidor, eres el 7º');
    });

    test('memberOrdinal', () => {
        const out = processPlaceholders('Miembro {memberOrdinal}', makeMember({ memberCount: 11 }));
        assert.equal(out, 'Miembro 11º');
    });

    test('channel con canal configurado', () => {
        const out = processPlaceholders('Ve a {channel}', makeMember(), { channelId: '999' });
        assert.equal(out, 'Ve a <#999>');
    });

    test('channel sin canal configurado queda vacío', () => {
        const out = processPlaceholders('Ve a {channel}!', makeMember());
        assert.equal(out, 'Ve a !');
    });

    test('placeholders desconocidos se dejan intactos', () => {
        const out = processPlaceholders('Hola {noexiste} y {user}', makeMember());
        assert.equal(out, 'Hola {noexiste} y <@123456789012345678>');
    });

    test('template vacío/null', () => {
        assert.equal(processPlaceholders('', makeMember()), '');
        assert.equal(processPlaceholders(null, makeMember()), '');
    });

    test('accountAge refleja la antigüedad de la cuenta', () => {
        const createdAt = new Date(fixedNow - 100 * 24 * 60 * 60 * 1000); // hace 100 días
        const out = processPlaceholders('Cuenta con {accountAge}', makeMember({ createdAt }));
        assert.equal(out, 'Cuenta con 3 meses');
    });

    test('joinAge refleja la antigüedad en el servidor', () => {
        const joinedAt = new Date(fixedNow - 2 * 60 * 60 * 1000); // hace 2 horas
        const out = processPlaceholders('Llevas {joinAge}', makeMember({ joinedAt }));
        assert.equal(out, 'Llevas 2 horas');
    });
});

describe('formatDuration', () => {
    test('menos de un minuto', () => {
        assert.equal(formatDuration(30 * 1000), 'menos de un minuto');
    });

    test('minutos con plural', () => {
        assert.equal(formatDuration(60 * 1000), '1 minuto');
        assert.equal(formatDuration(5 * 60 * 1000), '5 minutos');
    });

    test('horas', () => {
        assert.equal(formatDuration(90 * 60 * 1000), '1 hora');
        assert.equal(formatDuration(5 * 60 * 60 * 1000), '5 horas');
    });

    test('días', () => {
        assert.equal(formatDuration(3 * 24 * 60 * 60 * 1000), '3 días');
        assert.equal(formatDuration(1 * 24 * 60 * 60 * 1000), '1 día');
    });

    test('meses (usa divisor de 30.44 días/mes)', () => {
        assert.equal(formatDuration(32 * 24 * 60 * 60 * 1000), '1 mes');
        assert.equal(formatDuration(365 * 24 * 60 * 60 * 1000), '11 meses'); // 365/30.44 = 11.99 → 11
    });

    test('años', () => {
        assert.equal(formatDuration(400 * 24 * 60 * 60 * 1000), '1 año');
        assert.equal(formatDuration(800 * 24 * 60 * 60 * 1000), '2 años');
    });

    test('valores negativos se truncan a 0', () => {
        assert.equal(formatDuration(-5000), 'menos de un minuto');
    });
});

describe('ordinal', () => {
    test('concatena el símbolo º', () => {
        assert.equal(ordinal(1), '1º');
        assert.equal(ordinal(42), '42º');
    });
});

describe('listPlaceholders', () => {
    test('devuelve la lista documentada con todos los placeholders del motor', () => {
        const list = listPlaceholders();
        assert.ok(Array.isArray(list));
        assert.ok(list.length >= 15);
        for (const item of list) {
            assert.ok(item.name.startsWith('{') && item.name.endsWith('}'));
            assert.ok(typeof item.description === 'string' && item.description.length > 0);
            assert.ok(typeof item.example === 'string');
        }
    });
});
