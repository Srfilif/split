process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { VerificationData } from '@split/core';
import { VERIFICATION_STORE } from '../src/guilds/verification/verification.controller.js';
import { Jar, createTestApp, loginAgent } from './e2e-setup.js';
import type { TestApp } from './e2e-setup.js';

class MemoryVerification {
    public rows = new Map<string, VerificationData>();
    public async get(guildId: string) { return this.rows.get(guildId) ?? null; }
    public async save(guildId: string, config: Record<string, unknown>) {
        const row: VerificationData = { guildId, config, messageId: null, publishedAt: null, publishRequestedAt: null, publishError: null };
        this.rows.set(guildId, row);
        return row;
    }
    public async requestPublish(guildId: string) {
        const row = this.rows.get(guildId);
        if (!row) return false;
        row.publishRequestedAt = new Date();
        return true;
    }
}

const ROLE = '111111111111111111';
const UNVERIFIED = '222222222222222222';

describe('API e2e verificación', () => {
    let testApp: TestApp;
    let agent: Jar;

    before(async () => {
        testApp = await createTestApp([{ token: VERIFICATION_STORE, value: new MemoryVerification() }]);
        agent = new Jar(testApp.dispatch);
        await loginAgent(agent);
    });

    after(async () => {
        await testApp.app.close();
    });

    test('exige sesión y acceso al servidor', async () => {
        assert.equal((await new Jar(testApp.dispatch).request({ url: '/api/guilds/g1/verification' })).statusCode, 401);
        assert.equal((await agent.request({ url: '/api/guilds/g2/verification' })).statusCode, 403);
    });

    test('sin configuración devuelve los valores por defecto y avisa de lo que falta', async () => {
        const res = (await agent.request({ url: '/api/guilds/g1/verification' })).json() as { config: { enabled: boolean }; issues: string[] };
        assert.equal(res.config.enabled, false);
        assert.ok(res.issues.length > 0);
    });

    test('no permite activar una configuración que no puede funcionar', async () => {
        const bad = await agent.request({ method: 'PUT', url: '/api/guilds/g1/verification', payload: { enabled: true } });
        assert.equal(bad.statusCode, 400);
        const kickWithoutRole = await agent.request({
            method: 'PUT', url: '/api/guilds/g1/verification',
            payload: { enabled: true, verifiedRoleId: ROLE, kickAfterMinutes: 30 },
        });
        assert.equal(kickWithoutRole.statusCode, 400, 'expulsar sin rol de no verificado expulsaría a los miembros antiguos');
        assert.equal((await agent.request({ method: 'PUT', url: '/api/guilds/g1/verification', payload: { mode: 'RARO' } })).statusCode, 400);
    });

    test('guarda una configuración válida y publica el panel', async () => {
        assert.equal((await agent.request({ method: 'POST', url: '/api/guilds/g1/verification/publish' })).statusCode, 400, 'sin guardar no hay panel que publicar');
        const saved = await agent.request({
            method: 'PUT', url: '/api/guilds/g1/verification',
            payload: { enabled: true, mode: 'CAPTCHA', verifiedRoleId: ROLE, unverifiedRoleId: UNVERIFIED, kickAfterMinutes: 30, minAccountAgeDays: 3 },
        });
        assert.equal(saved.statusCode, 200, saved.body);
        const state = saved.json() as { config: { mode: string; minAccountAgeDays: number }; issues: string[] };
        assert.equal(state.config.mode, 'CAPTCHA');
        assert.deepEqual(state.issues, []);
        assert.equal((await agent.request({ method: 'POST', url: '/api/guilds/g1/verification/publish' })).statusCode, 200);
        const after = (await agent.request({ url: '/api/guilds/g1/verification' })).json() as { publishRequestedAt: string | null };
        assert.ok(after.publishRequestedAt);
    });

    test('se puede guardar desactivada aunque esté incompleta (borrador)', async () => {
        const draft = await agent.request({ method: 'PUT', url: '/api/guilds/g1/verification', payload: { enabled: false, mode: 'QUESTION' } });
        assert.equal(draft.statusCode, 200);
    });
});
