/**
 * Tarjeta de bienvenida/despedida en PNG (avatar + textos sobre fondo/overlay).
 * Las descargas (avatar y fondo) son best-effort: si fallan se omiten y la tarjeta se genera igual.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import { GlobalFonts, createCanvas, loadImage } from '@napi-rs/canvas';
import type { Image, SKRSContext2D } from '@napi-rs/canvas';
import type { TemplateImageCard } from '@split/contracts';

const WIDTH = 1024;
const HEIGHT = 360;
const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 5000;
export const DISPLAY_FONT = 'Split Display';
export const BODY_FONT = 'Split Body';
export const MONO_FONT = 'Split Mono';

let fontsReady = false;
export function registerFonts(): void {
    if (fontsReady) return;
    const dir = path.join(__dirname, '../data/fonts');
    GlobalFonts.registerFromPath(path.join(dir, 'space-grotesk-latin-700-normal.woff2'), DISPLAY_FONT);
    GlobalFonts.registerFromPath(path.join(dir, 'inter-latin-500-normal.woff2'), BODY_FONT);
    GlobalFonts.registerFromPath(path.join(dir, 'jetbrains-mono-latin-600-normal.woff2'), MONO_FONT);
    fontsReady = true;
}

export interface CardText {
    title: string;
    username: string;
    message: string;
}

export interface CardLoaders {
    /** Devuelve la imagen descargada o null si no se pudo (red, tamaño, destino no permitido). */
    loadImage: (url: string) => Promise<Image | null>;
}

function isPrivateAddress(address: string): boolean {
    if (isIP(address) === 6) {
        const lower = address.toLowerCase();
        return (
            lower === '::1' ||
            lower.startsWith('fc') ||
            lower.startsWith('fd') ||
            lower.startsWith('fe80') ||
            lower.startsWith('::ffff:')
        );
    }
    const [a = 0, b = 0] = address.split('.').map(Number);
    return (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 169 && b === 254)
    );
}

/** Descarga acotada: solo https, sin redirecciones, sin IPs privadas, con límite de tiempo y de bytes. */
export async function downloadImage(url: string): Promise<Image | null> {
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') return null;
        const { address } = await lookup(parsed.hostname);
        if (isPrivateAddress(address)) return null;
        const response = await fetch(parsed, { redirect: 'error', signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
        if (!response.ok) return null;
        if (!(response.headers.get('content-type') ?? '').startsWith('image/')) return null;
        const declared = Number(response.headers.get('content-length') ?? 0);
        if (declared > MAX_DOWNLOAD_BYTES) return null;
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > MAX_DOWNLOAD_BYTES) return null;
        return await loadImage(bytes);
    } catch {
        return null;
    }
}

function clipAvatar(
    ctx: SKRSContext2D,
    shape: TemplateImageCard['avatarShape'],
    x: number,
    y: number,
    size: number,
): void {
    ctx.beginPath();
    if (shape === 'circle') ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    else if (shape === 'rounded') ctx.roundRect(x, y, size, size, size * 0.22);
    else ctx.rect(x, y, size, size);
    ctx.closePath();
}

function fit(ctx: SKRSContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
}

export async function renderImageCard(
    card: TemplateImageCard,
    text: CardText,
    avatarUrl: string,
    loaders: CardLoaders = { loadImage: downloadImage },
): Promise<Buffer> {
    registerFonts();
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

    const size = card.design === 'classic' ? 150 : 170;
    const hasAvatar = card.design !== 'text';
    let avatarX = (WIDTH - size) / 2;
    let avatarY = 28;
    let textX = WIDTH / 2;
    let textY = 235;
    let align: SKRSContext2D['textAlign'] = 'center';
    let maxWidth = WIDTH - 120;

    if (card.design === 'left') {
        avatarX = 60;
        avatarY = (HEIGHT - size) / 2;
        textX = avatarX + size + 50;
        textY = 135;
        align = 'left';
        maxWidth = WIDTH - textX - 50;
    } else if (card.design === 'right') {
        avatarX = WIDTH - size - 60;
        avatarY = (HEIGHT - size) / 2;
        textX = 60;
        textY = 135;
        align = 'left';
        maxWidth = avatarX - 110;
    } else if (card.design === 'text') {
        textY = 115;
    }

    if (hasAvatar) {
        ctx.save();
        clipAvatar(ctx, card.avatarShape, avatarX, avatarY, size);
        ctx.clip();
        if (avatar) ctx.drawImage(avatar, avatarX, avatarY, size, size);
        else {
            ctx.fillStyle = card.colors.ring;
            ctx.fillRect(avatarX, avatarY, size, size);
        }
        ctx.restore();
        clipAvatar(ctx, card.avatarShape, avatarX, avatarY, size);
        ctx.lineWidth = 6;
        ctx.strokeStyle = card.colors.ring;
        ctx.stroke();
    }

    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    const lines: Array<{ value: string; color: string; font: string; dy: number }> = [
        {
            value: text.title,
            color: card.colors.title,
            font: `700 ${card.design === 'classic' ? 40 : 46}px "${DISPLAY_FONT}"`,
            dy: 0,
        },
        {
            value: text.username,
            color: card.colors.username,
            font: `700 ${card.design === 'classic' ? 30 : 34}px "${DISPLAY_FONT}"`,
            dy: 52,
        },
        { value: text.message, color: card.colors.message, font: `500 24px "${BODY_FONT}"`, dy: 94 },
    ];
    for (const line of lines) {
        if (!line.value) continue;
        ctx.font = line.font;
        ctx.fillStyle = line.color;
        ctx.fillText(fit(ctx, line.value, maxWidth), textX, textY + line.dy);
    }

    return canvas.encode('png');
}
