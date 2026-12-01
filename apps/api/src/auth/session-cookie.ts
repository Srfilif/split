import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Response } from 'express';

export const COOKIE_NAME = 'sb_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

export function newSid(): string {
    return randomBytes(24).toString('hex');
}

export function signSessionId(sid: string, secret: string): string {
    const sig = createHmac('sha256', secret).update(sid).digest();
    return `${Buffer.from(sid).toString('base64url')}.${sig.toString('base64url')}`;
}

export function verifySessionCookie(value: unknown, secret: string): string | null {
    if (!value || typeof value !== 'string') return null;
    const parts = value.split('.');
    if (parts.length !== 2) return null;
    let sid: string;
    try {
        sid = Buffer.from(parts[0] ?? '', 'base64url').toString('utf8');
    } catch {
        return null;
    }
    const expected = createHmac('sha256', secret).update(sid).digest();
    const actual = Buffer.from(parts[1] ?? '', 'base64url');
    if (actual.length !== expected.length) return null;
    if (!timingSafeEqual(actual, expected)) return null;
    return sid;
}

export function setSessionCookie(res: Response, sid: string, secret: string, secure: boolean): void {
    res.cookie(COOKIE_NAME, signSessionId(sid, secret), {
        httpOnly: true,
        sameSite: 'lax',
        secure,
        maxAge: SESSION_TTL_MS,
        path: '/',
    });
}

export function clearSessionCookie(res: Response): void {
    res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', path: '/' });
}
