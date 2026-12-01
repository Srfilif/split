import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { templateImageCardSchema } from '@split/contracts';
import { downloadImage, renderImageCard } from '../src/utils/welcomeImage';
import { applyTemplate } from '../src/utils/messageTemplate';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const text = { title: 'BIENVENIDO', username: 'Ana', message: 'Servidor de prueba' };

async function fakeAvatar() {
    const canvas = createCanvas(64, 64);
    canvas.getContext('2d').fillRect(0, 0, 64, 64);
    const { loadImage } = await import('@napi-rs/canvas');
    return loadImage(canvas.toBuffer('image/png'));
}

describe('renderImageCard', () => {
    for (const design of ['classic', 'text', 'left', 'right'] as const) {
        test(`genera un PNG con el diseño ${design}`, async () => {
            const card = templateImageCardSchema.parse({ enabled: true, design, overlayOpacity: 40 });
            const avatar = await fakeAvatar();
            const png = await renderImageCard(card, text, 'https://example.com/a.png', { loadImage: async () => avatar });
            assert.deepEqual(png.subarray(0, 4), PNG_SIGNATURE);
            assert.ok(png.length > 1000);
        });
    }

    test('si fallan las descargas igualmente genera la tarjeta', async () => {
        const card = templateImageCardSchema.parse({ enabled: true, backgroundUrl: 'https://example.com/bg.png' });
        const png = await renderImageCard(card, text, 'https://example.com/a.png', { loadImage: async () => null });
        assert.deepEqual(png.subarray(0, 4), PNG_SIGNATURE);
    });

    test('rechaza descargas a destinos no https o privados', async () => {
        assert.equal(await downloadImage('http://example.com/a.png'), null);
        assert.equal(await downloadImage('https://127.0.0.1/a.png'), null);
        assert.equal(await downloadImage('no es url'), null);
    });
});

describe('applyTemplate con imagen', () => {
    const image = { buffer: Buffer.from('x'), name: 'card.png' };
    const resolve = (value: string) => value;

    test('clásico sin embed: adjunta el archivo', () => {
        const payload = applyTemplate({ content: 'hola' }, { format: 'classic', image: { enabled: true } }, resolve, image) as { files: unknown[]; embeds?: unknown[] };
        assert.equal(payload.files.length, 1);
        assert.equal(payload.embeds, undefined);
    });

    test('posición embed crea un embed con la imagen', () => {
        const payload = applyTemplate({ content: 'hola' }, { format: 'classic', image: { enabled: true, position: 'embed' } }, resolve, image) as { embeds: Array<{ data: { image?: { url: string } } }> };
        assert.equal(payload.embeds[0]?.data.image?.url, 'attachment://card.png');
    });

    test('components añade la imagen como galería y adjunta el archivo', () => {
        const payload = applyTemplate({}, { format: 'components', blocks: [{ type: 'text', content: 'hola' }] }, resolve, image) as { files: unknown[]; flags: number };
        assert.equal(payload.files.length, 1);
        assert.ok(payload.flags > 0);
    });
});
