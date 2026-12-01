import { TEMPLATE_LIMITS } from '@split/contracts';
import type { TemplateBlock, TemplateImage } from '@split/contracts';
import { PLACEHOLDERS } from './sample';

const LABEL = { text: 'Texto', gallery: 'Galería de medios', separator: 'Separador' } as const;

function move<T>(list: T[], from: number, to: number): T[] {
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item as T);
    return next;
}

function ImageRow(props: {
    image: TemplateImage;
    onChange: (image: TemplateImage) => void;
    onRemove: () => void;
}): React.JSX.Element {
    return (
        <div className="grid gap-2 rounded-lg border border-line/60 bg-bg p-3">
            <input
                className="input"
                placeholder="https://… o {user.avatar}"
                aria-label="URL de la imagen"
                value={props.image.url}
                onChange={(event) => props.onChange({ ...props.image, url: event.target.value })}
            />
            <input
                className="input"
                placeholder="Descripción (texto alternativo)"
                aria-label="Descripción"
                maxLength={1024}
                value={props.image.description ?? ''}
                onChange={(event) => props.onChange({ ...props.image, description: event.target.value })}
            />
            <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-muted">
                    <input
                        type="checkbox"
                        className="accent-brand"
                        checked={props.image.spoiler === true}
                        onChange={(event) => props.onChange({ ...props.image, spoiler: event.target.checked })}
                    />
                    Spoiler
                </label>
                <button type="button" className="btn btn-danger btn-sm" onClick={props.onRemove}>
                    Quitar imagen
                </button>
            </div>
        </div>
    );
}

function BlockBody(props: { block: TemplateBlock; onChange: (block: TemplateBlock) => void }): React.JSX.Element {
    const { block, onChange } = props;
    if (block.type === 'separator') {
        return <p className="text-sm text-muted">Línea divisoria entre componentes.</p>;
    }
    if (block.type === 'text') {
        return (
            <div>
                <textarea
                    className="input min-h-24 resize-y"
                    aria-label="Contenido"
                    maxLength={TEMPLATE_LIMITS.textBlock}
                    value={block.content}
                    onChange={(event) => onChange({ ...block, content: event.target.value })}
                />
                <p className="mt-1 text-right text-xs text-muted">
                    {block.content.length} / {TEMPLATE_LIMITS.textBlock}
                </p>
            </div>
        );
    }
    return (
        <div className="space-y-2">
            {block.images.map((image, index) => (
                <ImageRow
                    key={index}
                    image={image}
                    onChange={(next) =>
                        onChange({ ...block, images: block.images.map((item, i) => (i === index ? next : item)) })
                    }
                    onRemove={() => onChange({ ...block, images: block.images.filter((_, i) => i !== index) })}
                />
            ))}
            {block.images.length < TEMPLATE_LIMITS.galleryImages ? (
                <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onChange({ ...block, images: [...block.images, { url: '' }] })}
                >
                    Agregar imagen ({block.images.length}/{TEMPLATE_LIMITS.galleryImages})
                </button>
            ) : null}
        </div>
    );
}

export function BlocksEditor(props: {
    blocks: TemplateBlock[];
    onChange: (blocks: TemplateBlock[]) => void;
}): React.JSX.Element {
    const { blocks, onChange } = props;
    const full = blocks.length >= TEMPLATE_LIMITS.blocks;
    const add = (block: TemplateBlock): void => onChange([...blocks, block]);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                    Componentes totales: {blocks.length}/{TEMPLATE_LIMITS.blocks}
                </p>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        disabled={full}
                        className="btn btn-ghost btn-sm"
                        onClick={() => add({ type: 'text', content: '' })}
                    >
                        + Texto
                    </button>
                    <button
                        type="button"
                        disabled={full}
                        className="btn btn-ghost btn-sm"
                        onClick={() => add({ type: 'gallery', images: [{ url: '' }] })}
                    >
                        + Galería
                    </button>
                    <button
                        type="button"
                        disabled={full}
                        className="btn btn-ghost btn-sm"
                        onClick={() => add({ type: 'separator' })}
                    >
                        + Separador
                    </button>
                </div>
            </div>
            {blocks.map((block, index) => (
                <div key={index} className="rounded-xl border border-line/70 bg-surface p-3">
                    <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">{LABEL[block.type]}</span>
                        <span className="flex gap-1">
                            <button
                                type="button"
                                aria-label="Subir"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onChange(move(blocks, index, index - 1))}
                            >
                                ↑
                            </button>
                            <button
                                type="button"
                                aria-label="Bajar"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onChange(move(blocks, index, index + 1))}
                            >
                                ↓
                            </button>
                            <button
                                type="button"
                                aria-label="Quitar componente"
                                className="btn btn-danger btn-sm"
                                onClick={() => onChange(blocks.filter((_, i) => i !== index))}
                            >
                                Quitar
                            </button>
                        </span>
                    </div>
                    <BlockBody
                        block={block}
                        onChange={(next) => onChange(blocks.map((item, i) => (i === index ? next : item)))}
                    />
                </div>
            ))}
            <p className="text-xs text-muted">
                Placeholders:{' '}
                {PLACEHOLDERS.map((token) => (
                    <code key={token} className="mr-1.5 rounded bg-raised px-1 font-mono">
                        {token}
                    </code>
                ))}
            </p>
        </div>
    );
}
