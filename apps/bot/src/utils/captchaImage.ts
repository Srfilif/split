/**
 * Imagen captcha: letras con rotación y desplazamiento aleatorios sobre ruido (líneas y puntos).
 * Es un obstáculo para scripts simples, no una protección contra OCR avanzado.
 */
import { createCanvas } from '@napi-rs/canvas';
import { MONO_FONT, registerFonts } from './welcomeImage.js';

const WIDTH = 320;
const HEIGHT = 110;

export function renderCaptcha(code: string, random: () => number = Math.random): Promise<Buffer> {
    registerFonts();
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#12152A';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const colors = ['#7C5CFF', '#22D3EE', '#A996FF', '#67E8F9', '#F5F7FF'];
    const color = () => colors[Math.floor(random() * colors.length)] as string;

    for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = color();
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1 + random() * 2;
        ctx.beginPath();
        ctx.moveTo(random() * WIDTH, random() * HEIGHT);
        ctx.bezierCurveTo(
            random() * WIDTH,
            random() * HEIGHT,
            random() * WIDTH,
            random() * HEIGHT,
            random() * WIDTH,
            random() * HEIGHT,
        );
        ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const step = WIDTH / (code.length + 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < code.length; i++) {
        ctx.save();
        ctx.translate(step * (i + 1), HEIGHT / 2 + (random() - 0.5) * 24);
        ctx.rotate((random() - 0.5) * 0.7);
        ctx.font = `600 ${52 + Math.floor(random() * 10)}px "${MONO_FONT}"`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(code[i] as string, 0, 0);
        ctx.restore();
    }

    for (let i = 0; i < 80; i++) {
        ctx.fillStyle = color();
        ctx.globalAlpha = 0.6;
        ctx.fillRect(random() * WIDTH, random() * HEIGHT, 2, 2);
    }
    ctx.globalAlpha = 1;
    return canvas.encode('png');
}
