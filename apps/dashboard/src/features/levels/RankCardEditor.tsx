import { RANK_CARD_DESIGNS, RANK_CARD_FONTS, rankCardSchema } from '@split/contracts';
import type { RankCard } from '@split/contracts';
import { Field } from '../../components/ui';

const DESIGN_LABEL = { classic: 'Clásico', left: 'A la izquierda', right: 'A la derecha' } as const;
const FONT_LABEL = { inter: 'Inter', 'space-grotesk': 'Space Grotesk', 'jetbrains-mono': 'JetBrains Mono' } as const;

export const DEFAULT_CARD: RankCard = rankCardSchema.parse({});

function ColorInput(props: { label: string; value: string; onChange: (value: string) => void }): React.JSX.Element {
    return (
        <Field label={props.label}>
            <span className="flex items-center gap-2">
                <input
                    type="color"
                    value={props.value}
                    onChange={(event) => props.onChange(event.target.value.toUpperCase())}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-line bg-bg p-1"
                />
                <span className="font-mono text-xs text-muted">{props.value}</span>
            </span>
        </Field>
    );
}

/** Aproximación en CSS de la tarjeta PNG (934x282) que genera /rank. */
export function RankCardPreview(props: { card: RankCard }): React.JSX.Element {
    const { card } = props;
    const avatar = (
        <span
            className="shrink-0 rounded-full"
            style={{
                width: card.design === 'classic' ? '13%' : '20%',
                aspectRatio: '1',
                backgroundColor: card.colors.bar,
                border: `3px solid ${card.colors.bar}`,
            }}
        />
    );
    const bar = (
        <div className="h-2.5 w-full rounded-full" style={{ backgroundColor: card.colors.barBackground }}>
            <div className="h-full w-[38%] rounded-full" style={{ backgroundColor: card.colors.bar }} />
        </div>
    );
    return (
        <div
            className="relative overflow-hidden rounded-xl"
            style={{
                aspectRatio: '934 / 282',
                backgroundColor: card.backgroundColor,
                backgroundImage: card.backgroundUrl ? `url(${card.backgroundUrl})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                fontFamily:
                    card.font === 'inter'
                        ? 'Inter'
                        : card.font === 'jetbrains-mono'
                          ? 'JetBrains Mono'
                          : 'Space Grotesk',
            }}
            role="img"
            aria-label="Vista previa de la tarjeta de rango"
        >
            <div
                className="absolute inset-0"
                style={{ backgroundColor: card.overlayColor, opacity: card.overlayOpacity / 100 }}
            />
            {card.design === 'classic' ? (
                <div className="relative flex h-full flex-col justify-between p-[4%]">
                    <div className="flex items-center gap-3">
                        {avatar}
                        <div>
                            <p className="text-base font-bold leading-tight" style={{ color: card.colors.text }}>
                                Ana María
                            </p>
                            <p className="text-xs" style={{ color: card.colors.rank }}>
                                NIVEL 12 · RANGO #3
                            </p>
                        </div>
                    </div>
                    <div>
                        <p className="mb-1 text-right text-[10px]" style={{ color: card.colors.text }}>
                            340 / 900 XP
                        </p>
                        {bar}
                    </div>
                </div>
            ) : (
                <div
                    className={`relative flex h-full items-center gap-4 p-[4%] ${card.design === 'right' ? 'flex-row-reverse' : ''}`}
                >
                    {avatar}
                    <div className="min-w-0 flex-1">
                        <p className="text-base font-bold leading-tight" style={{ color: card.colors.text }}>
                            Ana María
                        </p>
                        <p className="text-xs" style={{ color: card.colors.rank }}>
                            NIVEL 12 · RANGO #3
                        </p>
                        <p className="mb-1 mt-2 text-[10px]" style={{ color: card.colors.text }}>
                            340 / 900 XP
                        </p>
                        {bar}
                    </div>
                </div>
            )}
        </div>
    );
}

export function RankCardEditor(props: {
    value: RankCard | null | undefined;
    onChange: (value: RankCard) => void;
}): React.JSX.Element {
    const card = props.value ?? DEFAULT_CARD;
    const patch = (change: Partial<RankCard>): void => props.onChange({ ...card, ...change });
    const patchColor = (key: keyof RankCard['colors'], value: string): void =>
        patch({ colors: { ...card.colors, [key]: value } });

    return (
        <div className="space-y-5">
            <RankCardPreview card={card} />

            <Field label="Diseño">
                <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Diseño">
                    {RANK_CARD_DESIGNS.map((design) => (
                        <button
                            key={design}
                            type="button"
                            role="radio"
                            aria-checked={card.design === design}
                            onClick={() => patch({ design })}
                            className={`rounded-lg border px-3 py-2 text-sm transition-colors ${
                                card.design === design
                                    ? 'border-brand bg-brand/10 text-white'
                                    : 'border-line/70 text-muted hover:border-brand-soft/50'
                            }`}
                        >
                            {DESIGN_LABEL[design]}
                        </button>
                    ))}
                </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Fuente">
                    <select
                        className="input"
                        value={card.font}
                        onChange={(event) => patch({ font: event.target.value as RankCard['font'] })}
                    >
                        {RANK_CARD_FONTS.map((font) => (
                            <option key={font} value={font}>
                                {FONT_LABEL[font]}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="Imagen de fondo (URL)" help="Solo https. Vacío = color sólido.">
                    <input
                        className="input"
                        placeholder="https://…"
                        value={card.backgroundUrl ?? ''}
                        onChange={(event) => patch({ backgroundUrl: event.target.value || null })}
                    />
                </Field>
                <ColorInput
                    label="Color de fondo"
                    value={card.backgroundColor}
                    onChange={(backgroundColor) => patch({ backgroundColor })}
                />
                <ColorInput
                    label="Overlay"
                    value={card.overlayColor}
                    onChange={(overlayColor) => patch({ overlayColor })}
                />
            </div>

            <Field label={`Opacidad del overlay: ${card.overlayOpacity}%`}>
                <input
                    type="range"
                    min={0}
                    max={100}
                    value={card.overlayOpacity}
                    onChange={(event) => patch({ overlayOpacity: Number(event.target.value) })}
                    className="w-full accent-brand"
                />
            </Field>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <ColorInput label="Texto" value={card.colors.text} onChange={(value) => patchColor('text', value)} />
                <ColorInput label="Rango" value={card.colors.rank} onChange={(value) => patchColor('rank', value)} />
                <ColorInput
                    label="Barra de XP y aro"
                    value={card.colors.bar}
                    onChange={(value) => patchColor('bar', value)}
                />
                <ColorInput
                    label="Fondo de la barra"
                    value={card.colors.barBackground}
                    onChange={(value) => patchColor('barBackground', value)}
                />
            </div>
        </div>
    );
}
