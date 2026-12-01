/**
 * Tarjeta de rango (/rank) en PNG. Las descargas son best-effort, igual que en la tarjeta de bienvenida.
 */
import { createCanvas } from '@napi-rs/canvas';
import type { SKRSContext2D } from '@napi-rs/canvas';
import type { RankCard } from '@split/contracts';
import { BODY_FONT, DISPLAY_FONT, MONO_FONT, downloadImage, registerFonts } from './welcomeImage.js';
import type { CardLoaders } from './welcomeImage.js';

const WIDTH = 934;
const HEIGHT = 282;

export interface RankCardData {
    username: string;
    level: number;
    rank: number;
    /** XP ganada dentro del nivel actual y la necesaria para el siguiente. */
    xpInLevel: number;
    xpNeeded: number;
}

const FONT_FAMILY: Record<RankCard['font'], string> = {
    inter: BODY_FONT,
    'space-grotesk': DISPLAY_FONT,
    'jetbrains-mono': MONO_FONT,
};

function fit(ctx: SKRSContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
}

function bar(
    ctx: SKRSContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    progress: number,
    card: RankCard,
): void {
    ctx.fillStyle = card.colors.barBackground;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, height / 2);
    ctx.fill();
    const filled = Math.max(height, width * Math.min(1, Math.max(0, progress)));
    if (progress > 0) {
        ctx.fillStyle = card.colors.bar;
        ctx.beginPath();
        ctx.roundRect(x, y, filled, height, height / 2);
        ctx.fill();
    }
}

export async function renderRankCard(
    card: RankCard,
    data: RankCardData,
    avatarUrl: string,
    loaders: CardLoaders = { loadImage: downloadImage },
): Promise<Buffer> {
    registerFonts();
    const family = FONT_FAMILY[card.font];
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = card.backgroundColor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const [background, avatar] = await Promise.all([
        card.backgroundUrl ? loaders.loadImage(card.backgroundUrl) : Promise.resolve(null),
        loaders.loadImage(avatarUrl),
    ]);
    if (background) {
        const scale = Math.max(WIDTH / background.width, HEIGHT / background.height);
        const w = background.width * scale;
        const h = background.height * scale;
        ctx.drawImage(background, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
    }
    if (card.overlayOpacity > 0) {
        ctx.globalAlpha = card.overlayOpacity / 100;
        ctx.fillStyle = card.overlayColor;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.globalAlpha = 1;
    }

    const progress = data.xpNeeded > 0 ? data.xpInLevel / data.xpNeeded : 0;
    const big = card.design !== 'classic';
    const size = big ? 190 : 120;
    const pad = 40;
    const avatarX = card.design === 'right' ? WIDTH - size - pad : pad;
    const avatarY = big ? (HEIGHT - size) / 2 : pad;

    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + size / 2, avatarY + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    if (avatar) ctx.drawImage(avatar, avatarX, avatarY, size, size);
    else {
        ctx.fillStyle = card.colors.bar;
        ctx.fillRect(avatarX, avatarY, size, size);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(avatarX + size / 2, avatarY + size / 2, size / 2, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = card.colors.bar;
    ctx.stroke();

    // Zona de texto
    const left = card.design === 'right' ? pad : card.design === 'left' ? avatarX + size + 36 : avatarX + size + 30;
    const right = card.design === 'right' ? avatarX - 36 : WIDTH - pad;
    const textWidth = right - left;
    ctx.textBaseline = 'alphabetic';

    const stats = `NIVEL ${data.level}   ·   RANGO #${data.rank}`;
    const xpText = `${data.xpInLevel.toLocaleString('es-ES')} / ${data.xpNeeded.toLocaleString('es-ES')} XP`;

    if (card.design === 'classic') {
        ctx.textAlign = 'left';
        ctx.font = `700 40px "${family}"`;
        ctx.fillStyle = card.colors.text;
        ctx.fillText(fit(ctx, data.username, textWidth), left, avatarY + 50);
        ctx.font = `500 24px "${family}"`;
        ctx.fillStyle = card.colors.rank;
        ctx.fillText(stats, left, avatarY + 92);
        ctx.font = `500 22px "${family}"`;
        ctx.fillStyle = card.colors.text;
        ctx.textAlign = 'right';
        ctx.fillText(xpText, WIDTH - pad, HEIGHT - pad - 36);
        bar(ctx, pad, HEIGHT - pad - 24, WIDTH - pad * 2, 24, progress, card);
        return canvas.encode('png');
    }

    ctx.textAlign = 'left';
    ctx.font = `700 42px "${family}"`;
    ctx.fillStyle = card.colors.text;
    ctx.fillText(fit(ctx, data.username, textWidth), left, 90);
    ctx.font = `500 24px "${family}"`;
    ctx.fillStyle = card.colors.rank;
    ctx.fillText(stats, left, 130);
    ctx.font = `500 22px "${family}"`;
    ctx.fillStyle = card.colors.text;
    ctx.fillText(xpText, left, 186);
    bar(ctx, left, 200, textWidth, 24, progress, card);
    return canvas.encode('png');
}
