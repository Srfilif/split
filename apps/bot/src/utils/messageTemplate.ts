/**
 * Construye el payload de Discord a partir de una plantilla (@split/contracts).
 * - classic: conserva texto/embed ya construidos y añade una fila de botones de enlace.
 * - components: Components V2 (contenedor con texto, galería y separadores).
 */
import {
    ActionRowBuilder,
    AttachmentBuilder,
    EmbedBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    MessageFlags,
    SeparatorBuilder,
    TextDisplayBuilder,
} from 'discord.js';
import { parseTemplate } from '@split/contracts';
import type { MessageTemplate } from '@split/contracts';

const HTTP_URL = /^https?:\/\/\S+$/i;

export interface ClassicPayload {
    content?: string;
    embeds?: EmbedBuilder[];
}

/** Imagen generada (tarjeta PNG) lista para adjuntar. */
export interface ImageAttachment {
    buffer: Buffer;
    name: string;
}

function linkButtons(
    template: MessageTemplate,
    resolve: (text: string) => string,
): ActionRowBuilder<ButtonBuilder> | null {
    const buttons: ButtonBuilder[] = [];
    for (const item of template.buttons) {
        const url = resolve(item.url);
        if (!HTTP_URL.test(url)) continue;
        const button = new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel(resolve(item.label).slice(0, 80))
            .setURL(url);
        if (item.emoji) button.setEmoji(item.emoji);
        buttons.push(button);
    }
    return buttons.length > 0 ? new ActionRowBuilder<ButtonBuilder>().addComponents(buttons) : null;
}

function accentToInt(hex: string | null | undefined): number | null {
    return hex && /^#[0-9A-Fa-f]{6}$/.test(hex) ? parseInt(hex.slice(1), 16) : null;
}

function buildComponentsV2(template: MessageTemplate, resolve: (text: string) => string, image?: ImageAttachment) {
    const container = new ContainerBuilder();
    const accent = accentToInt(template.accentColor);
    if (accent !== null) container.setAccentColor(accent);

    let added = 0;
    for (const block of template.blocks) {
        if (block.type === 'text') {
            const content = resolve(block.content).trim();
            if (content === '') continue;
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(content.slice(0, 4000)));
            added += 1;
        } else if (block.type === 'separator') {
            container.addSeparatorComponents(new SeparatorBuilder());
            added += 1;
        } else {
            const gallery = new MediaGalleryBuilder();
            for (const image of block.images) {
                const url = resolve(image.url);
                if (!HTTP_URL.test(url)) continue;
                const item = new MediaGalleryItemBuilder().setURL(url).setSpoiler(image.spoiler === true);
                if (image.description) item.setDescription(resolve(image.description).slice(0, 1024));
                gallery.addItems(item);
            }
            if (gallery.items.length > 0) {
                container.addMediaGalleryComponents(gallery);
                added += 1;
            }
        }
    }
    if (added === 0 && !image) return null;
    if (image) {
        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(`attachment://${image.name}`)),
        );
    }

    const components: Array<ContainerBuilder | ActionRowBuilder<ButtonBuilder>> = [container];
    const row = linkButtons(template, resolve);
    if (row) components.push(row);
    const files = image ? [new AttachmentBuilder(image.buffer, { name: image.name })] : undefined;
    return { components, flags: MessageFlags.IsComponentsV2 as const, ...(files ? { files } : {}) };
}

/** Coloca la imagen en el payload clásico según `position`: dentro del embed o como adjunto. */
function withClassicImage(
    classic: ClassicPayload,
    template: MessageTemplate,
    image: ImageAttachment,
): ClassicPayload & { files: AttachmentBuilder[] } {
    const files = [new AttachmentBuilder(image.buffer, { name: image.name })];
    const url = `attachment://${image.name}`;
    const position = template.image?.position ?? 'auto';
    const first = classic.embeds?.[0];
    if (first && position !== 'attachment') {
        first.setImage(url);
        return { ...classic, files };
    }
    if (position === 'embed') {
        return { ...classic, embeds: [new EmbedBuilder().setImage(url).setColor(0x7c5cff)], files };
    }
    return { ...classic, files };
}

/** `classic` es el payload de texto/embed ya resuelto; la plantilla lo extiende o lo sustituye. */
export function applyTemplate(
    classic: ClassicPayload,
    rawTemplate: unknown,
    resolve: (text: string) => string,
    image?: ImageAttachment,
) {
    const template = parseTemplate(rawTemplate);
    if (!template) return classic;

    if (template.format === 'components') {
        const v2 = buildComponentsV2(template, resolve, image);
        if (v2) return v2;
        // Plantilla vacía o sin contenido válido: se cae al modo clásico.
    }
    const base = image ? withClassicImage(classic, template, image) : classic;
    const row = linkButtons(template, resolve);
    return row ? { ...base, components: [row] } : base;
}

/** Campos planos de un mensaje con embed opcional + plantilla (mismos nombres que bienvenidas). */
export interface TemplatedMessage {
    message?: string | null;
    embedEnabled?: boolean | null;
    embedColor?: string | null;
    embedTitle?: string | null;
    embedImageUrl?: string | null;
    embedThumbnailUrl?: string | null;
    embedFooter?: string | null;
    template?: unknown;
}

/** Texto o embed clásico a partir de los campos planos, y después la plantilla (botones / Components V2). */
export function buildTemplatedPayload(msg: TemplatedMessage, resolve: (text: string) => string) {
    const text = resolve(msg.message ?? '').trim();
    let classic: ClassicPayload;
    if (msg.embedEnabled === false) {
        classic = { content: text || '​' };
    } else {
        const embed = new EmbedBuilder().setColor(accentToInt(msg.embedColor) ?? 0x7c5cff);
        if (text) embed.setDescription(text.slice(0, 4096));
        const title = resolve(msg.embedTitle ?? '').trim();
        if (title) embed.setTitle(title.slice(0, 256));
        const footer = resolve(msg.embedFooter ?? '').trim();
        if (footer) embed.setFooter({ text: footer.slice(0, 2048) });
        const image = resolve(msg.embedImageUrl ?? '');
        if (HTTP_URL.test(image)) embed.setImage(image);
        const thumb = resolve(msg.embedThumbnailUrl ?? '');
        if (HTTP_URL.test(thumb)) embed.setThumbnail(thumb);
        if (!text && !title) embed.setDescription('​');
        classic = { embeds: [embed] };
    }
    return applyTemplate(classic, msg.template, resolve);
}

/** Añade filas de componentes al final del payload (clásico o Components V2). */
export function appendRows<T extends object>(payload: T, rows: ActionRowBuilder<ButtonBuilder>[]) {
    const current = (payload as { components?: unknown[] }).components ?? [];
    return { ...payload, components: [...current, ...rows] };
}
