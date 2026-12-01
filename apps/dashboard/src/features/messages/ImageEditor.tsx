import { AVATAR_SHAPES, IMAGE_DESIGNS, IMAGE_POSITIONS, templateImageCardSchema } from '@split/contracts';
import type { TemplateImageCard } from '@split/contracts';
import { Field, Switch } from '../../components/ui';

const DESIGN_LABEL: Record<(typeof IMAGE_DESIGNS)[number], string> = {
    classic: 'Clásico',
    text: 'De texto',
    left: 'A la izquierda',
    right: 'A la derecha',
};
const SHAPE_LABEL: Record<(typeof AVATAR_SHAPES)[number], string> = {
    circle: 'Círculo',
    rounded: 'Redondeado',
    square: 'Cuadrado',
};
const POSITION_LABEL: Record<(typeof IMAGE_POSITIONS)[number], { name: string; help: string }> = {
    auto: { name: 'Automática', help: 'En el embed si hay uno; si no, debajo del mensaje.' },
    attachment: { name: 'Adjunto', help: 'Siempre debajo del mensaje, fuera del embed.' },
    embed: { name: 'En un embed', help: 'Siempre en un embed, creado si no hay ninguno.' },
};

export const DEFAULT_IMAGE: TemplateImageCard = templateImageCardSchema.parse({});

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

export function ImageEditor(props: {
    value: TemplateImageCard | null | undefined;
    onChange: (value: TemplateImageCard) => void;
}): React.JSX.Element {
    const image = props.value ?? DEFAULT_IMAGE;
    const patch = (change: Partial<TemplateImageCard>): void => props.onChange({ ...image, ...change });
    const patchColor = (key: keyof TemplateImageCard['colors'], value: string): void =>
        patch({ colors: { ...image.colors, [key]: value } });

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h2 className="font-semibold text-white">Imagen</h2>
                    <p className="text-sm text-muted">Tarjeta con el avatar y textos del nuevo miembro.</p>
                </div>
                <Switch checked={image.enabled} onChange={(enabled) => patch({ enabled })} label="Imagen activada" />
            </div>

            {image.enabled ? (
                <div className="space-y-5">
                    <Field label="Diseño">
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Diseño">
                            {IMAGE_DESIGNS.map((design) => (
                                <button
                                    key={design}
                                    type="button"
                                    role="radio"
                                    aria-checked={image.design === design}
                                    onClick={() => patch({ design })}
                                    className={`rounded-lg border px-3 py-2 text-sm transition-colors ${
                                        image.design === design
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
                        <Field label="Forma del avatar">
                            <select
                                className="input"
                                value={image.avatarShape}
                                onChange={(event) =>
                                    patch({ avatarShape: event.target.value as TemplateImageCard['avatarShape'] })
                                }
                            >
                                {AVATAR_SHAPES.map((shape) => (
                                    <option key={shape} value={shape}>
                                        {SHAPE_LABEL[shape]}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Imagen de fondo (URL)" help="Solo https. Vacío = color sólido.">
                            <input
                                className="input"
                                placeholder="https://…"
                                value={image.backgroundUrl ?? ''}
                                onChange={(event) => patch({ backgroundUrl: event.target.value || null })}
                            />
                        </Field>
                        <ColorInput
                            label="Color de fondo"
                            value={image.backgroundColor}
                            onChange={(backgroundColor) => patch({ backgroundColor })}
                        />
                        <ColorInput
                            label="Overlay"
                            value={image.overlayColor}
                            onChange={(overlayColor) => patch({ overlayColor })}
                        />
                    </div>

                    <Field label={`Opacidad del overlay: ${image.overlayOpacity}%`}>
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={image.overlayOpacity}
                            onChange={(event) => patch({ overlayOpacity: Number(event.target.value) })}
                            className="w-full accent-brand"
                        />
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Título">
                            <input
                                className="input"
                                maxLength={100}
                                value={image.title}
                                onChange={(event) => patch({ title: event.target.value })}
                            />
                        </Field>
                        <Field label="Mensaje" help="Acepta placeholders.">
                            <input
                                className="input"
                                maxLength={100}
                                value={image.message}
                                onChange={(event) => patch({ message: event.target.value })}
                            />
                        </Field>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        <ColorInput
                            label="Título"
                            value={image.colors.title}
                            onChange={(value) => patchColor('title', value)}
                        />
                        <ColorInput
                            label="Usuario"
                            value={image.colors.username}
                            onChange={(value) => patchColor('username', value)}
                        />
                        <ColorInput
                            label="Mensaje"
                            value={image.colors.message}
                            onChange={(value) => patchColor('message', value)}
                        />
                        <ColorInput
                            label="Aro del avatar"
                            value={image.colors.ring}
                            onChange={(value) => patchColor('ring', value)}
                        />
                    </div>

                    <Field label="Posición en el mensaje">
                        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Posición">
                            {IMAGE_POSITIONS.map((position) => (
                                <button
                                    key={position}
                                    type="button"
                                    role="radio"
                                    aria-checked={image.position === position}
                                    onClick={() => patch({ position })}
                                    className={`rounded-lg border p-3 text-left transition-colors ${
                                        image.position === position
                                            ? 'border-brand bg-brand/10'
                                            : 'border-line/70 hover:border-brand-soft/50'
                                    }`}
                                >
                                    <span className="block text-sm font-semibold text-white">
                                        {POSITION_LABEL[position].name}
                                    </span>
                                    <span className="mt-0.5 block text-xs text-muted">
                                        {POSITION_LABEL[position].help}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </Field>
                </div>
            ) : null}
        </div>
    );
}
