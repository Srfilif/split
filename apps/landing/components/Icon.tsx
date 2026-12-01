/** Icono de marca (máscara CSS sobre /brand/icons/*.svg, hereda `currentColor`). */
export function Icon(props: { name: string; className?: string }): React.JSX.Element {
    const url = `url(/brand/icons/${props.name}.svg)`;
    return (
        <span
            aria-hidden
            className={`icon ${props.className ?? ''}`}
            style={{ WebkitMaskImage: url, maskImage: url }}
        />
    );
}
