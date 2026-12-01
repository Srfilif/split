import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { NextFunction, Request, Response } from 'express';
import { requestId } from '../src/common/http/request-id.middleware.js';
import type { RequestWithId } from '../src/common/http/request-id.middleware.js';
import { createRequestLogger } from '../src/common/http/request-logger.middleware.js';
import { securityHeaders } from '../src/common/http/security-headers.middleware.js';

function fakeResponse() {
    const emitter = new EventEmitter();
    const headers = new Map<string, string>();
    const removed: string[] = [];
    return {
        headers,
        removed,
        emitter,
        statusCode: 200,
        res: {
            setHeader: (name: string, value: string) => { headers.set(name, value); },
            removeHeader: (name: string) => { removed.push(name); },
            on: (event: string, listener: () => void) => { emitter.on(event, listener); },
        } as unknown as Response,
    };
}

describe('securityHeaders', () => {
    test('fija las cabeceras y retira X-Powered-By', () => {
        const fake = fakeResponse();
        let nextCalls = 0;
        const next: NextFunction = () => { nextCalls += 1; };
        securityHeaders({} as Request, fake.res, next);
        assert.equal(fake.headers.get('X-Content-Type-Options'), 'nosniff');
        assert.equal(fake.headers.get('X-Frame-Options'), 'DENY');
        assert.equal(fake.headers.get('Referrer-Policy'), 'no-referrer');
        assert.ok((fake.headers.get('Content-Security-Policy') ?? '').includes("default-src 'none'"));
        assert.ok((fake.headers.get('Permissions-Policy') ?? '').includes('camera=()'));
        assert.ok((fake.headers.get('Strict-Transport-Security') ?? '').startsWith('max-age='));
        assert.deepEqual(fake.removed, ['X-Powered-By']);
        assert.equal(nextCalls, 1);
    });
});

describe('requestId', () => {
    test('propaga el entrante y lo refleja en la respuesta', () => {
        const fake = fakeResponse();
        const req = { header: () => '  abc-123  ' } as unknown as Request;
        requestId(req, fake.res, (() => undefined) as NextFunction);
        assert.equal((req as RequestWithId).requestId, 'abc-123');
        assert.equal(fake.headers.get('X-Request-Id'), 'abc-123');
    });

    test('genera uno cuando no hay entrante', () => {
        const fake = fakeResponse();
        const req = { header: () => undefined } as unknown as Request;
        requestId(req, fake.res, (() => undefined) as NextFunction);
        const id = (req as RequestWithId).requestId ?? '';
        assert.ok(id.length >= 8);
        assert.equal(fake.headers.get('X-Request-Id'), id);
    });
});

describe('createRequestLogger', () => {
    test('registra método, ruta, estado y ms al terminar', () => {
        const fake = fakeResponse();
        (fake.res as unknown as { statusCode: number }).statusCode = 201;
        const lines: string[] = [];
        const middleware = createRequestLogger((message) => { lines.push(message); });
        let nextCalls = 0;
        middleware(
            { method: 'PUT', path: '/api/guilds/g1/logger' } as Request,
            fake.res,
            (() => { nextCalls += 1; }) as NextFunction,
        );
        assert.equal(nextCalls, 1);
        assert.deepEqual(lines, []);
        fake.emitter.emit('finish');
        assert.equal(lines.length, 1);
        assert.match(lines[0] ?? '', /^PUT \/api\/guilds\/g1\/logger 201 \d+ms$/);
    });

    test('omite /health y /ready', () => {
        for (const path of ['/health', '/ready']) {
            const fake = fakeResponse();
            const lines: string[] = [];
            const middleware = createRequestLogger((message) => { lines.push(message); });
            middleware({ method: 'GET', path } as Request, fake.res, (() => undefined) as NextFunction);
            fake.emitter.emit('finish');
            assert.deepEqual(lines, []);
        }
    });
});
