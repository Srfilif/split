import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { moderationWriteSchema } from '@split/contracts';
import type { ModerationWrite } from '@split/contracts';
import { ZodValidationPipe } from '../src/common/http/zod-validation.pipe.js';
import { ValidationException } from '../src/common/http/api-exceptions.js';

describe('ZodValidationPipe', () => {
    test('devuelve el valor normalizado si valida', () => {
        const pipe = new ZodValidationPipe<ModerationWrite>(moderationWriteSchema);
        assert.deepEqual(pipe.transform({ warnLimit: '5' }), { warnLimit: 5 });
    });

    test('lanza ValidationException con details campo a campo', () => {
        const pipe = new ZodValidationPipe<ModerationWrite>(moderationWriteSchema);
        try {
            pipe.transform({ warnLimit: 99 });
            assert.fail('debió lanzar');
        } catch (error) {
            assert.ok(error instanceof ValidationException);
            assert.equal(error.code, 'VALIDATION_ERROR');
            assert.equal(error.getStatus(), 400);
            const details = (error.getResponse() as { details: Array<{ path: string }> }).details;
            assert.equal(details[0]?.path, 'warnLimit');
        }
    });
});
