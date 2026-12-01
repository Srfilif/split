import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Response } from 'express';
import {
    COOKIE_NAME,
    clearSessionCookie,
    setSessionCookie,
    signSessionId,
    verifySessionCookie,
} from '../src/auth/session-cookie.js';

const SECRET = 'test-secret-para-firmar-sesiones';

function fakeRes(): { res: Response; calls: Array<{ name: string; args: unknown[] }> } {
    const calls: Array<{ name: string; args: unknown[] }> = [];
    const res = {
        cookie: (...args: unknown[]) => { calls.push({ name: 'cookie', args }); },
        clearCookie: (...args: unknown[]) => { calls.push({ name: 'clearCookie', args }); },
    } as unknown as Response;
    return { res, calls };
}

describe('session-cookie (paridad con auth.js)', () => {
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

    test('set/clear escriben la cookie sb_session HttpOnly', () => {
        const { res, calls } = fakeRes();
        setSessionCookie(res, 'abc123', SECRET, false);
        assert.equal(calls[0]?.name, 'cookie');
        assert.equal(calls[0]?.args[0], COOKIE_NAME);
        assert.equal((calls[0]?.args[2] as { httpOnly: boolean }).httpOnly, true);
        assert.equal((calls[0]?.args[2] as { secure: boolean }).secure, false);

        const secure = fakeRes();
        setSessionCookie(secure.res, 'abc123', SECRET, true);
        assert.equal((secure.calls[0]?.args[2] as { secure: boolean }).secure, true);

        clearSessionCookie(res);
        assert.equal(calls[1]?.name, 'clearCookie');
        assert.equal(calls[1]?.args[0], COOKIE_NAME);
    });
});
