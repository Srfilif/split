import type { MessageTemplate, TemplateImageCard } from '@split/contracts';

export interface PreviewInput {
    template: MessageTemplate;
    message: string;
    embedEnabled: boolean;
    embedColor: string;
    embedTitle: string;
    embedImageUrl: string;
    embedThumbnailUrl: string;
    embedFooter: string;
    resolve: (text: string) => string;
}

/** Markdown de Discord (negrita, cursiva, código) y menciones resaltadas, como se ve en el cliente. */
function mentions(text: string): React.ReactNode[] {
    return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|@\w+|#\w+)/g).map((part, index) => {
        if (/^\*\*[^*]+\*\*$/.test(part))
            return (
                <strong key={index} className="font-semibold text-white">
                    {part.slice(2, -2)}
                </strong>
            );
        if (/^`[^`]+`$/.test(part))
            return (
                <code key={index} className="rounded bg-raised px-1 font-mono text-xs">
                    {part.slice(1, -1)}
                </code>
            );
        if (/^\*[^*]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
        if (/^[@#]\w+/.test(part)) {
            return (
                <span key={index} className="rounded bg-brand/25 px-1 text-brand-soft">
                    {part}
                </span>
            );
        }
        return part;
    });
}

/** Aproximación en CSS de la tarjeta PNG que genera el bot (mismas proporciones 1024x360). */
function CardPreview(props: { card: TemplateImageCard; resolve: (text: string) => string }): React.JSX.Element {
    const { card, resolve } = props;
    const radius = card.avatarShape === 'circle' ? '9999px' : card.avatarShape === 'rounded' ? '22%' : '0';
    const avatar = (
        <span
            className="shrink-0 bg-brand"
            style={{ width: '24%', aspectRatio: '1', borderRadius: radius, border: `3px solid ${card.colors.ring}` }}
        />
    );
    const texts = (
        <div className={card.design === 'classic' || card.design === 'text' ? 'text-center' : ''}>
            <p className="font-display text-lg font-bold leading-tight" style={{ color: card.colors.title }}>
                {resolve(card.title)}
            </p>
            <p className="font-display text-sm font-bold" style={{ color: card.colors.username }}>
                Nuevo
            </p>
            <p className="text-xs" style={{ color: card.colors.message }}>
                {resolve(card.message)}
            </p>
        </div>
    );
    const direction =
        card.design === 'classic'
            ? 'flex-col'
            : card.design === 'text'
              ? 'flex-col justify-center'
              : card.design === 'right'
                ? 'flex-row-reverse'
                : 'flex-row';
    return (
        <div
            className="relative mt-2 max-w-md overflow-hidden rounded"
            style={{
                aspectRatio: '1024 / 360',
                backgroundColor: card.backgroundColor,
                backgroundImage: card.backgroundUrl ? `url(${card.backgroundUrl})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
            }}
            role="img"
            aria-label="Vista previa de la imagen"
        >
            <div
                className="absolute inset-0"
                style={{ backgroundColor: card.overlayColor, opacity: card.overlayOpacity / 100 }}
            />
            <div className={`relative flex h-full items-center justify-center gap-4 p-3 ${direction}`}>
                {card.design === 'text' ? null : avatar}
                {texts}
            </div>
        </div>
    );
}

function Buttons(props: { template: MessageTemplate; resolve: (text: string) => string }): React.JSX.Element | null {
    if (props.template.buttons.length === 0) return null;
    return (
        <div className="mt-2 flex flex-wrap gap-2">
            {props.template.buttons.map((button, index) => (
                <span
                    key={index}
                    className="inline-flex items-center gap-1.5 rounded bg-raised px-3 py-1.5 text-sm font-medium text-white"
                >
                    {button.emoji ? <span>{button.emoji}</span> : null}
                    {props.resolve(button.label)}
                    <span aria-hidden className="text-xs text-muted">
                        ↗
                    </span>
                </span>
            ))}
        </div>
    );
}

function Classic(props: PreviewInput): React.JSX.Element {
    const text = props.resolve(props.message);
    return (
        <>
            {!props.embedEnabled && text ? <p className="whitespace-pre-wrap break-words">{mentions(text)}</p> : null}
            {props.embedEnabled ? (
                <div
                    className="mt-1 max-w-md rounded border-l-4 bg-elevated p-3"
                    style={{ borderLeftColor: props.embedColor }}
                >
                    <div className="flex gap-3">
                        <div className="min-w-0 flex-1">
                            {props.embedTitle ? (
                                <p className="mb-1 font-semibold text-white">{props.resolve(props.embedTitle)}</p>
                            ) : null}
                            <p className="whitespace-pre-wrap break-words text-sm">{mentions(text)}</p>
                        </div>
                        <span className="h-14 w-14 shrink-0 rounded-full bg-raised" aria-label="Avatar" />
                    </div>
                    {props.embedImageUrl ? (
                        <img src={props.embedImageUrl} alt="" className="mt-3 max-h-48 w-full rounded object-cover" />
                    ) : null}
                    {props.embedFooter ? (
                        <p className="mt-2 text-xs text-muted">{props.resolve(props.embedFooter)}</p>
                    ) : null}
                </div>
            ) : null}
            <Buttons template={props.template} resolve={props.resolve} />
        </>
    );
}

function Components(props: PreviewInput): React.JSX.Element {
    const accent = props.template.accentColor ?? '#7C5CFF';
    return (
        <>
            <div
                className="mt-1 max-w-md space-y-3 rounded border-l-4 bg-elevated p-3"
                style={{ borderLeftColor: accent }}
            >
                {props.template.blocks.length === 0 ? (
                    <p className="text-sm text-muted">Añade componentes para ver la vista previa.</p>
                ) : null}
                {props.template.blocks.map((block, index) => {
                    if (block.type === 'text') {
                        return (
                            <p key={index} className="whitespace-pre-wrap break-words text-sm">
                                {mentions(props.resolve(block.content))}
                            </p>
                        );
                    }
                    if (block.type === 'separator') return <hr key={index} className="border-line" />;
                    return (
                        <div
                            key={index}
                            className="grid gap-1"
                            style={{ gridTemplateColumns: `repeat(${Math.min(block.images.length, 2)}, 1fr)` }}
                        >
                            {block.images.map((image, imageIndex) => (
                                <img
                                    key={imageIndex}
                                    src={props.resolve(image.url)}
                                    alt={image.description ?? ''}
                                    className={`h-32 w-full rounded object-cover ${image.spoiler ? 'blur-md' : ''}`}
                                />
                            ))}
                        </div>
                    );
                })}
            </div>
            <Buttons template={props.template} resolve={props.resolve} />
        </>
    );
}

/** Aproximación de cómo se verá el mensaje en Discord (no es idéntico píxel a píxel). */
export function TemplatePreview(props: PreviewInput): React.JSX.Element {
    return (
        <div className="rounded-xl border border-line/70 bg-[#1a1c2e] p-4 text-sm text-zinc-200">
            <div className="flex gap-3">
                <img src="/brand/symbol.svg" alt="" className="h-10 w-10 shrink-0 rounded-full bg-brand p-1.5" />
                <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white">
                        Split{' '}
                        <span className="ml-1 rounded bg-brand px-1 text-[10px] font-bold uppercase text-white">
                            Bot
                        </span>
                    </p>
                    {props.template.format === 'components' ? <Components {...props} /> : <Classic {...props} />}
                    {props.template.image?.enabled ? (
                        <CardPreview card={props.template.image} resolve={props.resolve} />
                    ) : null}
                </div>
            </div>
        </div>
    );
}
