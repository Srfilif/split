import { DEFAULT_TEMPLATE } from '@split/contracts';
import type { MessageTemplate, TemplateBlock } from '@split/contracts';

/**
 * Lectura del editor: SIN validar el contenido. Un botón o una imagen recién añadidos están vacíos
 * y no pasarían el esquema; si se validara aquí la plantilla se descartaría y el elemento desaparecería.
 */
export function editableTemplate(value: unknown): MessageTemplate {
    if (typeof value !== 'object' || value === null) return DEFAULT_TEMPLATE;
    const raw = value as Partial<MessageTemplate>;
    return {
        ...raw,
        format: raw.format === 'components' ? 'components' : 'classic',
        blocks: Array.isArray(raw.blocks) ? raw.blocks : [],
        buttons: Array.isArray(raw.buttons) ? raw.buttons : [],
        accentColor: raw.accentColor ?? null,
    };
}

/** Antes de guardar: quita botones, imágenes y galerías incompletos (el esquema estricto los rechazaría). */
export function sanitizeTemplate<T>(value: T): T {
    if (typeof value !== 'object' || value === null) return value;
    const template = editableTemplate(value);
    const buttons = template.buttons.filter(
        (button) => button.label.trim() !== '' && /^(https?:\/\/\S+|\{[\w.]+\}\S*)$/i.test(button.url.trim()),
    );
    const blocks = template.blocks.flatMap((block): TemplateBlock[] => {
        if (block.type !== 'gallery') return [block];
        const images = block.images.filter((image) => /^(https?:\/\/\S+|\{[\w.]+\}\S*)$/i.test(image.url.trim()));
        return images.length > 0 ? [{ ...block, images }] : [];
    });
    return { ...template, buttons, blocks } as T;
}
