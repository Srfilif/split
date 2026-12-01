/**
 * Geometría del logo de Split. Todo está dibujado con trazados (sin depender de fuentes):
 *  - SÍMBOLO: una "S" formada por dos arcos elípticos tangentes, cortada por una diagonal ("split") y
 *    con sus dos mitades desplazadas, cada una con su color.
 *  - WORDMARK: "Split" monolínea con terminales redondeados; la S repite el corte y el punto de la "i"
 *    toma el color de acento.
 */
const tokens = require('../tokens.json');

const c = tokens.colors;
const f = (n) => Number(n.toFixed(2));

/**
 * Trazado de una S centrada en `cx` cuyo punto de unión está en `jointY`.
 * `ry` es el radio vertical de cada arco; `rx` el horizontal.
 * Devuelve el path (línea central) y el punto de unión.
 */
function sPath({ cx, jointY, rx, ry }) {
    const startAngle = (-35 * Math.PI) / 180;
    const endAngle = (145 * Math.PI) / 180;
    const topCy = jointY - ry;
    const botCy = jointY + ry;
    const sx = cx + rx * Math.cos(startAngle);
    const sy = topCy + ry * Math.sin(startAngle);
    const ex = cx + rx * Math.cos(endAngle);
    const ey = botCy + ry * Math.sin(endAngle);
    // Arco superior (termina en la unión) y arco inferior (empieza en ella).
    const d1 = `M${f(sx)} ${f(sy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx)} ${f(jointY)}`;
    const d2 = `M${f(cx)} ${f(jointY)} A${f(rx)} ${f(ry)} 0 1 1 ${f(ex)} ${f(ey)}`;
    return { d: `${d1} ${d2.replace(/^M[^A]*/, '')}`, d1, d2, joint: { x: cx, y: jointY } };
}

/** Polígonos (clip) a cada lado de la diagonal x + y = k. */
function splitClips(k, big = 2000) {
    const upper = `${-big},${k + big} ${k + big},${-big} ${-big},${-big}`;
    const lower = `${-big},${k + big} ${k + big},${-big} ${big},${-big} ${big},${big} ${-big},${big}`;
    return { upper, lower };
}

/**
 * La S partida: dos copias del mismo trazado recortadas por la diagonal y desplazadas.
 * `idPrefix` evita colisiones de ids al incrustar varios SVG en una página.
 */
function splitS({ id, cx, jointY, rx, ry, stroke, shift, upperFill, lowerFill }) {
    const { d1, d2, joint } = sPath({ cx, jointY, rx, ry });
    const k = joint.x + joint.y;
    const clips = splitClips(k);
    const common = `fill="none" stroke-width="${f(stroke)}" stroke-linecap="round" stroke-linejoin="round"`;
    return (
        `<clipPath id="${id}-u"><polygon points="${clips.upper}"/></clipPath>` +
        `<clipPath id="${id}-l"><polygon points="${clips.lower}"/></clipPath>` +
        `<g clip-path="url(#${id}-u)"><path d="${d1}" ${common} stroke="${upperFill}" transform="translate(${-shift} ${-shift})"/></g>` +
        `<g clip-path="url(#${id}-l)"><path d="${d2}" ${common} stroke="${lowerFill}" transform="translate(${shift} ${shift})"/></g>`
    );
}

/** Colores del símbolo según el fondo donde se use. */
const THEMES = {
    // Sobre fondos oscuros (por defecto)
    dark: { upper: c.violet[300], lower: c.cyan[500], text: c.text.primary, accent: c.cyan[500] },
    // Sobre fondos claros
    light: { upper: c.violet[600], lower: c.cyan[700], text: c.text.onLight, accent: c.cyan[700] },
    // Sobre el squircle violeta del icono
    onBrand: { upper: '#FFFFFF', lower: c.cyan[300], text: '#FFFFFF', accent: c.cyan[300] },
    mono: (color) => ({ upper: color, lower: color, text: color, accent: color }),
};

/** El símbolo sin fondo, en un viewBox 0 0 512 512 (S de 232×340 centrada). */
function symbolInner({ id, theme }) {
    return splitS({
        id,
        cx: 256,
        jointY: 256,
        rx: 84,
        ry: 70,
        stroke: 60,
        shift: 7,
        upperFill: theme.upper,
        lowerFill: theme.lower,
    });
}

/** Squircle del icono de aplicación (esquinas continuas aproximadas con rx). */
function iconSquircle({ id, size = 512, radius = 118 }) {
    return (
        `<defs><linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0" stop-color="${c.violet[500]}"/><stop offset="1" stop-color="${c.violet[700]}"/></linearGradient>` +
        `<radialGradient id="${id}-glow" cx="0.28" cy="0.18" r="0.8"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.28"/>` +
        `<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>` +
        `<rect width="${size}" height="${size}" rx="${radius}" fill="url(#${id}-bg)"/>` +
        `<rect width="${size}" height="${size}" rx="${radius}" fill="url(#${id}-glow)"/>`
    );
}

// ──────────────────────────────────────────────
// Wordmark monolínea
// ──────────────────────────────────────────────

const W = {
    stroke: 36,
    xh: 104, // altura de x (línea central) sobre la base
    asc: 176, // altura de ascendentes
    desc: 72, // descendente de la p
    gap: 28,
};

/**
 * "Split" en coordenadas con la base en y=0 (y crece hacia abajo). Devuelve { svg, width, bounds }.
 * `theme` define colores: la S usa upper/lower; el resto `text`; el punto de la i `accent`.
 */
function wordmarkInner({ id, theme }) {
    const s = W.stroke;
    const half = s / 2;
    const ry = W.asc / 4;
    const rx = ry * 1.2;
    const sCx = half + rx;
    const jointY = -W.asc / 2;
    const parts = [];

    parts.push(
        splitS({ id, cx: sCx, jointY, rx, ry, stroke: s, shift: 4.5, upperFill: theme.upper, lowerFill: theme.lower }),
    );
    let x = sCx + rx + half + W.gap + half; // centro del trazo de la p
    const common = `fill="none" stroke="${theme.text}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"`;

    // p: asta + panza
    const rb = W.xh / 2;
    parts.push(`<path d="M${f(x)} ${-W.xh}V${W.desc}" ${common}/>`);
    parts.push(`<circle cx="${f(x + rb)}" cy="${-rb}" r="${rb}" ${common}/>`);
    x = x + 2 * rb + half + W.gap + half;

    // l
    parts.push(`<path d="M${f(x)} ${-W.asc}V0" ${common}/>`);
    x += s + W.gap;

    // i (el punto toma el acento)
    parts.push(`<path d="M${f(x)} ${-W.xh}V0" ${common}/>`);
    parts.push(`<circle cx="${f(x)}" cy="${-W.asc + 10}" r="${half + 2}" fill="${theme.accent}"/>`);
    x += half + W.gap + half + 34 + 4;

    // t: asta con gancho + barra
    parts.push(`<path d="M${f(x)} ${-W.asc + 24}V-34A34 34 0 0 0 ${f(x + 34)} 0" ${common}/>`);
    parts.push(`<path d="M${f(x - 34)} ${-W.xh}H${f(x + 58)}" ${common}/>`);
    const right = x + 58 + half;

    const bounds = { x: 0, y: -W.asc - half, width: right, height: W.asc + half + W.desc + half };
    return { svg: parts.join(''), width: right, bounds };
}

module.exports = { tokens, c, f, THEMES, sPath, splitS, symbolInner, iconSquircle, wordmarkInner, W };
