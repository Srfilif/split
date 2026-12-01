/**
 * Iconos de módulos (rejilla de 24 px, trazo de 2, terminales redondeados, `currentColor`).
 * Un icono por función del bot; el mismo set sirve para el dashboard, los emojis y la documentación.
 */
const ICONS = {
    moderation: { label: 'Moderación', d: ['M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z'] },
    automod: { label: 'AutoMod', d: ['M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z', 'M9 12l2 2 4-4'] },
    antiraid: { label: 'Antiraid', d: ['M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z', 'M12 8v4', 'M12 15.5v.01'] },
    economy: {
        label: 'Economía',
        d: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M14.6 9.3c-.6-.8-1.5-1.3-2.6-1.3-1.5 0-2.6.8-2.6 1.9 0 2.8 5.2 1.3 5.2 4.1 0 1.1-1.1 2-2.6 2-1.2 0-2.2-.5-2.8-1.4', 'M12 6v2', 'M12 16v2'],
    },
    levels: {
        label: 'Niveles',
        d: ['M8 21h8', 'M12 17v4', 'M7 4h10v5a5 5 0 0 1-10 0V4z', 'M17 5h3v2a3 3 0 0 1-3 3', 'M7 5H4v2a3 3 0 0 0 3 3'],
    },
    tickets: {
        label: 'Tickets',
        d: ['M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z', 'M14 6v2', 'M14 11v2', 'M14 16v2'],
    },
    giveaways: {
        label: 'Sorteos',
        d: ['M20 12v9H4v-9', 'M2 7h20v5H2z', 'M12 21V7', 'M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z', 'M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z'],
    },
    suggestions: {
        label: 'Sugerencias',
        d: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'],
    },
    logger: { label: 'Logger', d: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 8h6', 'M9 12h6', 'M9 16h4'] },
    welcome: { label: 'Bienvenidas', d: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8.5 14a4.5 4.5 0 0 0 7 0', 'M9 9.5v.01', 'M15 9.5v.01'] },
    polls: { label: 'Encuestas', d: ['M5 12v8', 'M12 4v16', 'M19 9v11'] },
    reminders: { label: 'Recordatorios', d: ['M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'M12 9v4l2.5 2', 'M5 3 2 6', 'M22 6l-3-3'] },
    starboard: { label: 'Starboard', d: ['M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5z'] },
    voice: { label: 'Voz temporal', d: ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3', 'M8 21h8'] },
    trivia: { label: 'Trivia', d: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7', 'M12 17v.01'] },
    utilities: {
        label: 'Utilidades',
        d: ['M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.4 2.4-2.6-.6-.6-2.6 2.6-2.5z'],
    },
    reactionroles: { label: 'Reaction roles', d: ['M3 12V4h8l10 10-8 8L3 12z', 'M7.5 7.5v.01'] },
    customcommands: { label: 'Comandos personalizados', d: ['M4 17l6-6-6-6', 'M12 19h8'] },
    fun: {
        label: 'Diversión',
        d: ['M6 12h4', 'M8 10v4', 'M15 13v.01', 'M18 11v.01', 'M17.3 5H6.7a4 4 0 0 0-3.9 3.2L2 15a3 3 0 0 0 5 2.2L9 15h6l2 2.2A3 3 0 0 0 22 15l-.8-6.8A4 4 0 0 0 17.3 5z'],
    },
    dashboard: { label: 'Dashboard', d: ['M3 3h8v8H3z', 'M13 3h8v5h-8z', 'M13 11h8v10h-8z', 'M3 14h8v7H3z'] },
    api: { label: 'API', d: ['M16 18l6-6-6-6', 'M8 6l-6 6 6 6'] },
};

/** SVG de un icono: 24×24, `currentColor` por defecto. */
function iconSvg(name, { color = 'currentColor', size = 24, strokeWidth = 2 } = {}) {
    const icon = ICONS[name];
    const paths = icon.d.map((d) => `<path d="${d}"/>`).join('');
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" ` +
        `stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" ` +
        `role="img" aria-label="${icon.label}">${paths}</svg>`
    );
}

/** Contenido interno de un icono, para incrustarlo dentro de otro SVG con transform. */
function iconInner(name) {
    return ICONS[name].d.map((d) => `<path d="${d}"/>`).join('');
}

module.exports = { ICONS, iconSvg, iconInner };
