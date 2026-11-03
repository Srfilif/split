// Sin logs a archivo durante los tests
process.env.LOG_TO_FILE = 'false';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
    signSessionId,
    verifySessionCookie,
    parseCookies,
    buildAuthorizeUrl,
    createState,
    consumeState,
    canManageGuild,
} = require('../src/dashboard/auth');
const { publicSchema, getModule, ValidationError, validators } = require('../src/dashboard/modules');

const SECRET = 'test-secret-para-firmar-sesiones';

describe('auth — cookies de sesión firmadas', () => {
    test('firmar y verificar conserva el sid', () => {
        const cookie = signSessionId('abc123', SECRET);
        assert.equal(verifySessionCookie(cookie, SECRET), 'abc123');
    });

    test('rechaza cookies manipuladas', () => {
        const cookie = signSessionId('abc123', SECRET);
        const tampered = `${cookie.split('.')[0]}.${Buffer.from('x'.repeat(32)).toString('base64url')}`;
        assert.equal(verifySessionCookie(tampered, SECRET), null);
    });

    test('rechaza otro secreto y valores malformados', () => {
        const cookie = signSessionId('abc123', SECRET);
        assert.equal(verifySessionCookie(cookie, 'otro-secreto'), null);
        assert.equal(verifySessionCookie('basura', SECRET), null);
        assert.equal(verifySessionCookie('', SECRET), null);
        assert.equal(verifySessionCookie(null, SECRET), null);
    });

    test('parseCookies extrae pares clave=valor', () => {
        assert.deepEqual(parseCookies('a=1; sb_session=xyz; b=2'), { a: '1', sb_session: 'xyz', b: '2' });
        assert.deepEqual(parseCookies(null), {});
        assert.deepEqual(parseCookies(''), {});
    });
});

describe('auth — OAuth2', () => {
    test('buildAuthorizeUrl incluye los parámetros necesarios', () => {
        const url = new URL(buildAuthorizeUrl({
            clientId: 'cid123',
            redirectUri: 'http://localhost:3000/auth/callback',
            state: 'state123',
        }));
        assert.equal(url.hostname, 'discord.com');
        assert.equal(url.searchParams.get('client_id'), 'cid123');
        assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:3000/auth/callback');
        assert.equal(url.searchParams.get('response_type'), 'code');
        assert.equal(url.searchParams.get('state'), 'state123');
        assert.ok(url.searchParams.get('scope').includes('identify'));
        assert.ok(url.searchParams.get('scope').includes('guilds'));
    });

    test('el state es de un solo uso', () => {
        const state = createState('/dashboard');
        assert.ok(consumeState(state));
        assert.equal(consumeState(state), null);
        assert.equal(consumeState('inexistente'), null);
    });
});

describe('auth — canManageGuild', () => {
    test('dueño siempre puede', () => {
        assert.equal(canManageGuild({ owner: true, permissions: '0' }), true);
    });

    test('bit Manage Guild (0x20) otorga acceso', () => {
        assert.equal(canManageGuild({ owner: false, permissions: String(0x20) }), true);
        assert.equal(canManageGuild({ owner: false, permissions: String(0x20 | 0x08) }), true);
    });

    test('sin bit ni ownership deniega', () => {
        assert.equal(canManageGuild({ owner: false, permissions: '0' }), false);
        assert.equal(canManageGuild({ owner: false, permissions: '8' }), false);
        assert.equal(canManageGuild(null), false);
        assert.equal(canManageGuild({}), false);
    });
});

describe('modules — esquema público', () => {
    test('expone los 9 módulos con campos', () => {
        const schema = publicSchema();
        const ids = schema.map(m => m.id).sort();
        assert.deepEqual(ids, [
            'automod', 'economy', 'goodbye', 'levels', 'logger',
            'moderation', 'suggestions', 'tickets', 'welcome',
        ]);
        for (const m of schema) {
            assert.ok(m.name, `${m.id} sin nombre`);
            assert.ok(Array.isArray(m.fields) && m.fields.length > 0, `${m.id} sin campos`);
            assert.equal(typeof m.read, 'undefined', 'el esquema no debe exponer funciones');
        }
    });

    test('getModule devuelve null con ids desconocidos', () => {
        assert.ok(getModule('welcome'));
        assert.equal(getModule('noexiste'), null);
    });
});

describe('modules — validadores', () => {
    const { vBool, vInt, vStr, vId, vIdList, vStrList, vColor, vOneOf, vUrl, parseJsonArray } = validators;

    function rejects(fn) {
        assert.throws(fn, ValidationError);
    }

    test('vBool', () => {
        assert.equal(vBool(true, 'f'), true);
        assert.equal(vBool('false', 'f'), false);
        rejects(() => vBool('si', 'f'));
    });

    test('vInt con rango', () => {
        assert.equal(vInt(5, 'f', { min: 1, max: 10 }), 5);
        assert.equal(vInt('7', 'f'), 7);
        rejects(() => vInt(0, 'f', { min: 1 }));
        rejects(() => vInt(11, 'f', { max: 10 }));
        rejects(() => vInt(1.5, 'f'));
        rejects(() => vInt('abc', 'f'));
    });

    test('vStr recorta y limita', () => {
        assert.equal(vStr('  hola  ', 'f'), 'hola');
        rejects(() => vStr('', 'f'));
        rejects(() => vStr('x'.repeat(11), 'f', { max: 10 }));
    });

    test('vId acepta snowflakes o vacío→null', () => {
        assert.equal(vId('123456789012345678', 'f'), '123456789012345678');
        assert.equal(vId('', 'f'), null);
        assert.equal(vId(null, 'f'), null);
        rejects(() => vId('abc', 'f'));
        rejects(() => vId('123', 'f'));
    });

    test('vIdList filtra vacíos y dedup', () => {
        assert.deepEqual(vIdList(['11111', '22222', '11111'], 'f'), ['11111', '22222']);
        assert.deepEqual(vIdList('11111, 22222', 'f'), ['11111', '22222']);
        assert.deepEqual(vIdList(null, 'f'), []);
        rejects(() => vIdList(['no-id'], 'f'));
    });

    test('vStrList acepta array o texto multilínea', () => {
        assert.deepEqual(vStrList('a\nb\n\na', 'f'), ['a', 'b']);
        assert.deepEqual(vStrList(null, 'f'), []);
        rejects(() => vStrList(['x'.repeat(101)], 'f'));
    });

    test('vColor valida hexadecimal', () => {
        assert.equal(vColor('#ff0000', 'f'), '#ff0000');
        assert.equal(vColor('', 'f', '#000000'), '#000000');
        rejects(() => vColor('rojo', 'f'));
        rejects(() => vColor('#12345', 'f'));
    });

    test('vOneOf y vUrl', () => {
        assert.equal(vOneOf('BAN', 'f', ['KICK', 'BAN']), 'BAN');
        rejects(() => vOneOf('NUKLEAR', 'f', ['KICK', 'BAN']));
        assert.equal(vUrl('https://x.com/a.png', 'f'), 'https://x.com/a.png');
        assert.equal(vUrl('', 'f'), null);
        rejects(() => vUrl('ftp://x', 'f'));
    });

    test('parseJsonArray tolera basura', () => {
        assert.deepEqual(parseJsonArray('["a"]'), ['a']);
        assert.deepEqual(parseJsonArray('no-json'), []);
        assert.deepEqual(parseJsonArray(null), []);
    });
});
