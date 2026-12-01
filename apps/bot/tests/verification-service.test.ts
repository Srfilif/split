import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_VERIFICATION_CONFIG, verificationConfigSchema } from '@split/contracts';
import verificationService from '../src/services/verificationService';
import { renderCaptcha } from '../src/utils/captchaImage';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

describe('captcha', () => {
    test('genera un PNG y distintos aleatorios dan imágenes distintas', async () => {
        const a = await renderCaptcha('AB3K9', () => 0.3);
        const b = await renderCaptcha('AB3K9', () => 0.8);
        assert.deepEqual(a.subarray(0, 4), PNG);
        assert.notDeepEqual(a, b);
    });
});

describe('buildPanel', () => {
    test('trae el botón ver:start con la etiqueta configurada', () => {
        const config = verificationConfigSchema.parse({ buttonLabel: 'Entrar' });
        const payload = verificationService.buildPanel(config, 'Mi servidor') as {
            components: Array<{ components: Array<{ data: { custom_id?: string; label?: string } }> }>;
        };
        const button = payload.components[0]?.components[0]?.data;
        assert.equal(button?.custom_id, 'ver:start');
        assert.equal(button?.label, 'Entrar');
    });

    test('el panel por defecto tiene texto', () => {
        const payload = verificationService.buildPanel(DEFAULT_VERIFICATION_CONFIG, 'S') as { embeds: Array<{ data: { description?: string } }> };
        assert.ok((payload.embeds[0]?.data.description ?? '').length > 0);
    });
});
