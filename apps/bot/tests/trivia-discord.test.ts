import './setup-env.js';
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTriviaModule } from '@split/core';
import type { FetchLike } from '@split/core';
import triviaService, { buildTriviaMessage } from '../src/services/triviaService.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

const enc = encodeURIComponent;
const apiBody = {
    response_code: 0,
    results: [
        {
            difficulty: 'easy',
            category: enc('Science: Computers'),
            question: enc('What does CPU stand for?'),
            correct_answer: enc('Central Processing Unit'),
            incorrect_answers: [enc('Central Process Unit'), enc('Computer Personal Unit'), enc('Central Processor Unit')],
        },
    ],
};

const fakeFetch: FetchLike = async () => ({ ok: true, status: 200, json: async () => apiBody });

function button(customId: string, userId: string) {
    const out: { updates: any[]; replies: any[] } = { updates: [], replies: [] };
    const interaction: any = {
        customId,
        user: { id: userId },
        update: async (p: any) => out.updates.push(p),
        reply: async (p: any) => out.replies.push(p),
    };
    return { interaction, out };
}

async function startQuestion() {
    triviaService.useModule(createTriviaModule({ fetch: fakeFetch, random: () => 0 }));
    const result = await triviaService.core.start.execute({ sessionId: 'sess-1', difficulty: 'easy' });
    assert.ok(result.ok);
    const edits: any[] = [];
    triviaService.track('sess-1', result.value.question, 'en', { edit: async (p: any) => edits.push(p) } as any);
    return { question: result.value.question, edits };
}

describe('trivia (capa Discord)', () => {
    afterEach(() => triviaService.useModule(null));

    test('buildTriviaMessage no revela la respuesta hasta el final', () => {
        const question = { category: 'c', difficulty: 'easy' as const, question: 'q', options: ['a', 'b', 'c', 'd'], correctIndex: 2 };
        const open = buildTriviaMessage('s1', question, 'es');
        assert.ok(!JSON.stringify(open.embeds[0]?.toJSON()).includes('✅'));
        assert.ok(open.components[0]?.components.every((b) => (b.toJSON() as { disabled?: boolean }).disabled !== true));
        const done = buildTriviaMessage('s1', question, 'es', { revealIndex: 2, winnerId: '<@1>' });
        assert.match(JSON.stringify(done.embeds[0]?.toJSON()), /✅ \*\*C\.\*\*/);
        assert.ok(done.components[0]?.components.every((b) => (b.toJSON() as { disabled?: boolean }).disabled === true));
    });

    test('el primero en acertar gana y se revela; los demás reciben aviso', async () => {
        const { question } = await startQuestion();
        const wrongIndex = (question.correctIndex + 1) % 4;

        const wrong = button(`trivia:sess-1:${wrongIndex}`, 'u1');
        assert.equal(await triviaService.handleButton(wrong.interaction), true);
        assert.match(wrong.out.replies[0].content, /Wrong answer/);

        const again = button(`trivia:sess-1:${question.correctIndex}`, 'u1');
        await triviaService.handleButton(again.interaction);
        assert.match(again.out.replies[0].content, /already answered/);

        const win = button(`trivia:sess-1:${question.correctIndex}`, 'u2');
        await triviaService.handleButton(win.interaction);
        assert.match(JSON.stringify(win.out.updates[0].embeds[0].toJSON()), /<@u2> got it/);

        const late = button(`trivia:sess-1:${question.correctIndex}`, 'u3');
        await triviaService.handleButton(late.interaction);
        assert.match(late.out.replies[0].content, /already has a winner|is over/);
    });

    test('al expirar sin ganador edita el mensaje revelando la respuesta', async () => {
        const { question, edits } = await startQuestion();
        await triviaService.expire('sess-1');
        assert.equal(edits.length, 1);
        const rendered = JSON.stringify(edits[0].embeds[0].toJSON());
        assert.match(rendered, /Nobody got it/);
        assert.ok(rendered.includes(`✅ **${['A', 'B', 'C', 'D'][question.correctIndex]}.**`));
    });

    test('ignora botones de otros sistemas', async () => {
        triviaService.useModule(createTriviaModule({ fetch: fakeFetch }));
        const foreign = button('poll:1:0', 'u1');
        assert.equal(await triviaService.handleButton(foreign.interaction), false);
    });
});
