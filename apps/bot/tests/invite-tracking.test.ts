import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectUsedInvite } from '../src/services/inviteTracking';
import type { InviteSnapshot } from '../src/services/inviteTracking';

const snap = (uses: number, inviterId: string | null = 'u1', maxUses = 0): InviteSnapshot => ({ uses, maxUses, inviterId });
const map = (entries: Record<string, InviteSnapshot>) => new Map(Object.entries(entries));

describe('detectUsedInvite', () => {
    test('detecta la invitación cuyo contador subió', () => {
        const used = detectUsedInvite(map({ abc: snap(3), xyz: snap(1, 'u2') }), map({ abc: snap(3), xyz: snap(2, 'u2') }));
        assert.deepEqual(used, { code: 'xyz', inviterId: 'u2' });
    });

    test('una invitación nueva con un uso cuenta como usada', () => {
        assert.deepEqual(detectUsedInvite(map({}), map({ nueva: snap(1, 'u3') })), { code: 'nueva', inviterId: 'u3' });
    });

    test('invitación agotada que desaparece al entrar', () => {
        const used = detectUsedInvite(map({ ultima: snap(4, 'u4', 5) }), map({}));
        assert.deepEqual(used, { code: 'ultima', inviterId: 'u4' });
    });

    test('ambiguo (varias subieron) o sin cambios devuelve null', () => {
        assert.equal(detectUsedInvite(map({ a: snap(1), b: snap(1) }), map({ a: snap(2), b: snap(2) })), null);
        assert.equal(detectUsedInvite(map({ a: snap(1) }), map({ a: snap(1) })), null);
    });

    test('una invitación borrada a mano (sin agotar) no cuenta', () => {
        assert.equal(detectUsedInvite(map({ a: snap(1, 'u1', 5) }), map({})), null);
        assert.equal(detectUsedInvite(map({ a: snap(1) }), map({})), null);
    });
});
