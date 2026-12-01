import { TEMPLATE_LIMITS } from '@split/contracts';
import type { TemplateButton } from '@split/contracts';

export function ButtonsEditor(props: {
    buttons: TemplateButton[];
    onChange: (buttons: TemplateButton[]) => void;
}): React.JSX.Element {
    const { buttons, onChange } = props;
    const patch = (index: number, change: Partial<TemplateButton>): void =>
        onChange(buttons.map((button, i) => (i === index ? { ...button, ...change } : button)));

    return (
        <div className="space-y-3">
            {buttons.length === 0 ? (
                <p className="text-sm text-muted">Sin botones. Los botones abren un enlace.</p>
            ) : null}
            {buttons.map((button, index) => (
                <div
                    key={index}
                    className="grid gap-2 rounded-xl border border-line/70 bg-surface p-3 sm:grid-cols-[1fr_1.4fr_5rem_auto]"
                >
                    <input
                        className="input"
                        aria-label="Texto del botón"
                        placeholder="Texto"
                        maxLength={TEMPLATE_LIMITS.buttonLabel}
                        value={button.label}
                        onChange={(event) => patch(index, { label: event.target.value })}
                    />
                    <input
                        className="input"
                        aria-label="URL del botón"
                        placeholder="https://…"
                        value={button.url}
                        onChange={(event) => patch(index, { url: event.target.value })}
                    />
                    <input
                        className="input"
                        aria-label="Emoji"
                        placeholder="Emoji"
                        maxLength={8}
                        value={button.emoji ?? ''}
                        onChange={(event) => patch(index, { emoji: event.target.value || null })}
                    />
                    <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onChange(buttons.filter((_, i) => i !== index))}
                    >
                        Quitar
                    </button>
                </div>
            ))}
            {buttons.length < TEMPLATE_LIMITS.buttons ? (
                <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onChange([...buttons, { label: '', url: '', emoji: null }])}
                >
                    + Añadir botón ({buttons.length}/{TEMPLATE_LIMITS.buttons})
                </button>
            ) : null}
        </div>
    );
}
