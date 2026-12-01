import './setup-env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureCommand, registry } from '../src/observability/metrics.js';

test('measureCommand cuenta éxitos y errores y relanza el error', async () => {
    await measureCommand('ping', async () => 'ok');
    await assert.rejects(
        measureCommand('boom', async () => {
            throw new Error('x');
        }),
        /x/,
    );
    const text = await registry.metrics();
    assert.match(text, /bot_commands_total\{command="ping",status="ok"\} 1/);
    assert.match(text, /bot_commands_total\{command="boom",status="error"\} 1/);
    assert.match(text, /bot_command_duration_seconds_count\{command="ping"\} 1/);
});
