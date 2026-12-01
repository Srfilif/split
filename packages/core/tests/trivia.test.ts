import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuestion, buildTriviaCustomId, parseTriviaCustomId, shuffle } from '../src/trivia/domain/trivia.js';
import { createTriviaModule } from '../src/trivia/trivia-module.js';
import { MemoryTriviaSessionStore } from '../src/trivia/infrastructure/memory-session-store.js';
import type { FetchLike } from '../src/utilities/infrastructure/http/http-providers.js';

const enc = encodeURIComponent;
const apiBody = {
    response_code: 0,
    results: [
        {
            type: 'multiple',
            difficulty: 'hard',
            category: enc('Entertainment: Music'),
            question: enc('¿Cuál álbum es también una película?'),
            correct_answer: enc('The Wall'),
            incorrect_answers: [enc('Animals'), enc('Meddle'), enc('Atom Heart Mother')],
        },
    ],
};

function fetchReturning(body: unknown, status = 200): { fetch: FetchLike; urls: string[] } {
    const urls: string[] = [];
    return {
        urls,
        fetch: async (url) => {
            urls.push(url);
            return { ok: status < 400, status, json: async () => body };
        },
    };
}

describe('reglas de trivia', () => {
    test('shuffle es determinista con RNG fijo y no pierde elementos', () => {
        const items = [1, 2, 3, 4];
        const a = shuffle(items, () => 0);
        assert.deepEqual(a, shuffle(items, () => 0));
        assert.deepEqual([...a].sort(), items);
        assert.deepEqual(items, [1, 2, 3, 4]);
    });

    test('buildQuestion ubica la respuesta correcta tras barajar', () => {
        for (const r of [0, 0.3, 0.7, 0.99]) {
            const q = buildQuestion(
                { category: 'c', difficulty: 'easy', question: 'q', correctAnswer: 'ok', incorrectAnswers: ['a', 'b', 'c'] },
                () => r,
            );
            assert.equal(q.options[q.correctIndex], 'ok');
            assert.equal(q.options.length, 4);
        }
    });

    test('customId ida y vuelta; rechaza ajenos', () => {
        assert.deepEqual(parseTriviaCustomId(buildTriviaCustomId('ab12-cd34', 2)), { sessionId: 'ab12-cd34', optionIndex: 2 });
        assert.equal(parseTriviaCustomId('poll:1:2'), null);
    });
});

describe('sesiones de trivia', () => {
    test('el primero en acertar gana, los fallos solo cuentan una vez y la sesión se cierra', () => {
        const store = new MemoryTriviaSessionStore();
        store.start('s1', 2, 1000);
        assert.deepEqual(store.answer('s1', 'a', 0, 10), { status: 'wrong' });
        assert.deepEqual(store.answer('s1', 'a', 2, 11), { status: 'already-answered' });
        assert.deepEqual(store.answer('s1', 'b', 2, 12), { status: 'correct', correctIndex: 2 });
        assert.deepEqual(store.answer('s1', 'c', 2, 13), { status: 'closed', correctIndex: 2 });
    });

    test('expira por tiempo, no existe tras cerrarla', () => {
        const store = new MemoryTriviaSessionStore();
        store.start('s1', 1, 1000);
        assert.deepEqual(store.answer('s1', 'a', 1, 1000), { status: 'expired', correctIndex: 1 });
        assert.equal(store.close('s1'), 1);
        assert.deepEqual(store.answer('s1', 'a', 1, 1), { status: 'not-found' });
        assert.equal(store.close('s1'), null);
    });
});

describe('caso de uso con Open Trivia DB', () => {
    test('decodifica la respuesta, baraja y registra la sesión', async () => {
        const { fetch, urls } = fetchReturning(apiBody);
        const now = new Date('2026-01-01T00:00:00Z');
        const trivia = createTriviaModule({ fetch, clock: { now: () => now }, random: () => 0 });
        const started = await trivia.start.execute({ sessionId: 'sess1', difficulty: 'hard' });
        assert.ok(started.ok);
        assert.match(urls[0] ?? '', /difficulty=hard/);
        assert.equal(started.value.question.question, '¿Cuál álbum es también una película?');
        assert.equal(started.value.question.category, 'Entertainment: Music');
        assert.equal(started.value.question.options[started.value.question.correctIndex], 'The Wall');
        assert.equal(started.value.expiresAtMs, now.getTime() + 30_000);

        const correct = started.value.question.correctIndex;
        assert.deepEqual(await trivia.answer.execute({ sessionId: 'sess1', userId: 'u1', optionIndex: correct }), {
            status: 'correct',
            correctIndex: correct,
        });
    });

    test('límite de uso, error HTTP y sin resultados', async () => {
        const limited = createTriviaModule({ fetch: fetchReturning({ response_code: 5, results: [] }).fetch });
        assert.deepEqual(await limited.start.execute({ sessionId: 's', difficulty: null }), { ok: false, error: 'UNAVAILABLE' });
        const http429 = createTriviaModule({ fetch: fetchReturning({}, 429).fetch });
        assert.deepEqual(await http429.start.execute({ sessionId: 's', difficulty: null }), { ok: false, error: 'UNAVAILABLE' });
        const empty = createTriviaModule({ fetch: fetchReturning({ response_code: 1, results: [] }).fetch });
        assert.deepEqual(await empty.start.execute({ sessionId: 's', difficulty: null }), { ok: false, error: 'NOT_FOUND' });
    });
});
