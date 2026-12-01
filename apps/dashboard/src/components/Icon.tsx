/** Icono de marca: máscara CSS sobre /brand/icons/<name>.svg, hereda `currentColor`. */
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

const MODULE_ICONS = new Set([
    'moderation',
    'automod',
    'antiraid',
    'economy',
    'levels',
    'tickets',
    'giveaways',
    'suggestions',
    'logger',
    'welcome',
    'polls',
    'reminders',
    'starboard',
    'trivia',
    'utilities',
    'voice',
    'reactionroles',
    'customcommands',
]);

/** Icono de un módulo; los que no tienen uno propio (p. ej. goodbye) usan el de bienvenida. */
export function moduleIcon(moduleId: string): string {
    if (MODULE_ICONS.has(moduleId)) return moduleId;
    if (moduleId === 'goodbye' || moduleId === 'invites') return 'welcome';
    return 'dashboard';
}
