// Sin logs a archivo durante los tests (el Logger lo lee al importarse)
process.env.LOG_TO_FILE = 'false';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const automodService = require('../src/services/automodService');
const {
    detectInvite,
    detectLink,
    detectWord,
    countMentions,
    countEmojis,
    normalizeText,
} = automodService;

describe('detectInvite', () => {
    test('detecta discord.gg clásico', () => {
        assert.deepEqual(detectInvite('entra a discord.gg/abc123'), { code: 'abc123', whitelisted: false });
    });

    test('detecta discord.com/invite y discordapp.com/invite', () => {
        assert.equal(detectInvite('mira https://discord.com/invite/xyz789').code, 'xyz789');
        assert.equal(detectInvite('mira https://discordapp.com/invite/old_skul').code, 'old_skul');
    });

    test('no detecta en textos limpios', () => {
        assert.equal(detectInvite('hola a todos'), null);
        assert.equal(detectInvite(''), null);
        assert.equal(detectInvite('discord.com/invite'), null); // sin código
    });

    test('con whitelist devuelve el código para resolver después', () => {
        const result = detectInvite('discord.gg/abc123', ['111111111111111111']);
        assert.equal(result.code, 'abc123');
        assert.equal(result.whitelisted, null);
    });
});

describe('detectLink', () => {
    test('detecta links http/https y www', () => {
        assert.equal(detectLink('mira https://spam.example.com/x').hostname, 'spam.example.com');
        assert.equal(detectLink('www.malicioso.net').hostname, 'malicioso.net');
    });

    test('no detecta en textos limpios', () => {
        assert.equal(detectLink('hola mundo'), null);
        assert.equal(detectLink('visita mi servidor'), null);
    });

    test('whitelist por dominio exacto', () => {
        const wl = ['youtube.com'];
        assert.equal(detectLink('https://youtube.com/watch?v=1', wl), null);
        assert.equal(detectLink('mira esto https://spam.io', wl).hostname, 'spam.io');
    });

    test('whitelist acepta subdominios pero no coincidencias parciales', () => {
        const wl = ['youtube.com'];
        assert.equal(detectLink('https://www.youtube.com/watch', wl), null);      // www + exacto
        assert.equal(detectLink('https://music.youtube.com/x', wl), null);        // subdominio
        assert.equal(detectLink('https://notyoutube.com/x', wl).hostname, 'notyoutube.com'); // parcial ≠ whitelisted
    });

    test('whitelist con múltiples dominios', () => {
        const wl = ['github.com', 'gist.github.com'];
        assert.equal(detectLink('https://gist.github.com/user/abc', wl), null);
        assert.equal(detectLink('https://gitlab.com/x', wl).hostname, 'gitlab.com');
    });
});

describe('detectWord (con normalización)', () => {
    const banned = ['groseria', 'tonto'];
    const wl = [];

    test('detecta la palabra exacta', () => {
        assert.equal(detectWord('qué groseria eres', banned, wl), 'groseria');
    });

    test('ignora mayúsculas', () => {
        assert.equal(detectWord('GROSERIA!!!', banned, wl), 'groseria');
    });

    test('detecta con acentos (evasión)', () => {
        assert.equal(detectWord('qué grósería', banned, wl), 'groseria');
    });

    test('detecta leetspeak básico (0→o, 1→i, 3→e, 4→a, 5→s, 7→t)', () => {
        assert.equal(detectWord('gr0ser14', banned, wl), 'groseria');
        assert.equal(detectWord('70n70', banned, wl), 'tonto');
    });

    test('detecta con letras repetidas de relleno (waaarn)', () => {
        assert.equal(detectWord('groseriiiia', banned, wl), 'groseria');
    });

    test('whitelist de palabras tiene prioridad', () => {
        assert.equal(detectWord('groseria', ['groseria'], ['groseria']), null);
    });

    test('lista vacía nunca detecta', () => {
        assert.equal(detectWord('cualquier cosa', [], []), null);
    });
});

describe('normalizeText', () => {
    test('minúsculas y acentos', () => {
        assert.equal(normalizeText('HÓLA MUndo'), 'hola mundo');
    });

    test('leetspeak', () => {
        assert.equal(normalizeText('h0l4'), 'hola');
        assert.equal(normalizeText('b13nv3n1d0'), 'bienvenido');
    });

    test('colapsa repeticiones de 3+ (no de 2)', () => {
        assert.equal(normalizeText('holaaaa'), 'hola');
        assert.equal(normalizeText('waaarn'), 'warn'); // 3 a's → colapsa
        assert.equal(normalizeText('coolee'), 'coolee'); // doble e intacta
        assert.equal(normalizeText('llorro'), 'llorro'); // 'll' y 'rr' intactas
    });

    test('símbolos comunes', () => {
        assert.equal(normalizeText('@doro$'), 'adoros');
    });
});

describe('countMentions', () => {
    test('cuenta usuarios y roles', () => {
        assert.equal(countMentions('<@123> <@456>'), 2);
        assert.equal(countMentions('<@&789>'), 1);
        assert.equal(countMentions('<@123> <@&789> <@!999>'), 3);
    });

    test('soporta formato con ! (nickname)', () => {
        assert.equal(countMentions('<@!12345>'), 1);
    });

    test('no cuenta menciones malformadas ni timestamps', () => {
        assert.equal(countMentions('hola @todos'), 0);
        assert.equal(countMentions('<t:1234567890:F>'), 0);
        assert.equal(countMentions(''), 0);
    });
});

describe('countEmojis', () => {
    test('cuenta emojis custom', () => {
        assert.equal(countEmojis('<:pepe:123456789012345678> <:owo:123456789012345678>'), 2);
    });

    test('cuenta emojis animados', () => {
        assert.equal(countEmojis('<a:baile:123456789012345678>'), 1);
    });

    test('cuenta emojis unicode', () => {
        assert.equal(countEmojis('🎉🎊🥳'), 3);
        assert.equal(countEmojis('hola 😊'), 1);
    });

    test('mezcla custom + unicode', () => {
        assert.equal(countEmojis('🎉 <:pepe:123456789012345678> 👋'), 3);
    });

    test('texto sin emojis', () => {
        assert.equal(countEmojis('solo texto'), 0);
    });
});

describe('handleMessage — anti-invite (regresión: _isInviteWhitelisted es async)', () => {
    const baseSettings = {
        enabled: true,
        exemptChannels: '[]',
        exemptRoles: '[]',
        whitelistInvites: '[]',
        whitelistLinks: '[]',
        bannedWords: '[]',
        antiInvite: true,
        antiLinks: false,
        antiWords: false,
        antiMention: false,
        antiMassEmoji: false,
        antiSpam: false,
        maxMentions: 5,
        maxEmojis: 10,
        spamMessages: 5,
        spamWindowSec: 5,
        action: 'DELETE',
        timeoutSeconds: 600,
        logChannelId: null,
    };

    function mockMessage(content) {
        return {
            id: `m-${Math.random().toString(36).slice(2)}`,
            content,
            guildId: 'g1',
            channelId: 'c1',
            guild: { id: 'g1', name: 'Test', channels: { cache: new Map() } },
            author: { id: 'u1', tag: 'User#0001', bot: false },
            member: {
                roles: { cache: { some: () => false } },
                permissions: { has: () => false },
                moderatable: false,
            },
            delete: async () => {},
        };
    }

    function stubPrisma(settings) {
        Object.defineProperty(automodService, 'prisma', {
            value: {
                autoModSettings: { upsert: async () => settings },
                autoModWhitelistWord: { findMany: async () => [] },
                autoModStrike: { create: async () => ({ id: 1 }) },
            },
            configurable: true,
        });
    }

    function unstub() {
        delete automodService.prisma;
        automodService.init(null);
        automodService._inviteCache = new Map();
    }

    test('una invite dispara la acción configurada', async () => {
        stubPrisma({ ...baseSettings });
        try {
            const result = await automodService.handleMessage(mockMessage('únete a discord.gg/spam123'));
            assert.equal(result.module, 'INVITE');
            assert.equal(result.action, 'DELETE');
        } finally {
            unstub();
        }
    });

    test('una invite de un guild whitelisteado se permite', async () => {
        stubPrisma({ ...baseSettings, whitelistInvites: '["g-allowed"]' });
        automodService.init({ fetchInvite: async () => ({ guild: { id: 'g-allowed' } }) });
        try {
            const result = await automodService.handleMessage(mockMessage('mira discord.gg/amigos456'));
            assert.equal(result.module, null);
            assert.equal(result.action, null);
        } finally {
            unstub();
        }
    });

    test('un mensaje limpio no dispara nada', async () => {
        stubPrisma({ ...baseSettings });
        try {
            const result = await automodService.handleMessage(mockMessage('hola a todos, ¿cómo están?'));
            assert.equal(result.module, null);
            assert.equal(result.action, null);
        } finally {
            unstub();
        }
    });
});
