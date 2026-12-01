/**
 * Composición de logos, banners y escenas a partir de la geometría y las fuentes.
 */
const { c, f, THEMES, symbolInner, iconSquircle, wordmarkInner, tokens } = require('./geometry.cjs');
const { textPath, measure } = require('./text.cjs');
const { iconInner } = require('./icons.cjs');

const NS = 'xmlns="http://www.w3.org/2000/svg"';

function doc({ w, h, body, title, desc }) {
    return (
        `<svg ${NS} width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">` +
        `<title id="t">${title}</title><desc id="d">${desc}</desc>${body}</svg>`
    );
}

// ──────────────────────────────────────────────
// Logos
// ──────────────────────────────────────────────

/** Icono de aplicación: squircle violeta con la S partida. */
function symbolIcon({ id = 'sym', fullBleed = false } = {}) {
    const radius = fullBleed ? 0 : 118;
    return doc({
        w: 512,
        h: 512,
        title: 'Split — icono',
        desc: 'Una S partida en diagonal en dos mitades, blanca y cian, sobre un cuadrado violeta.',
        body: iconSquircle({ id, radius }) + symbolInner({ id, theme: THEMES.onBrand }),
    });
}

/** La S sin fondo, para colocar sobre superficies oscuras o claras. */
function symbolMark(theme, { id = 'mark' } = {}) {
    return doc({
        w: 512,
        h: 512,
        title: 'Split — símbolo',
        desc: 'La S partida de Split sin fondo.',
        body: symbolInner({ id, theme }),
    });
}

function wordmarkDoc(theme, { id = 'wm', pad = 24 } = {}) {
    const wm = wordmarkInner({ id, theme });
    const b = wm.bounds;
    const w = Math.round(b.width + pad * 2);
    const h = Math.round(b.height + pad * 2);
    return {
        wm,
        svg:
            `<svg ${NS} width="${w}" height="${h}" viewBox="${f(b.x - pad)} ${f(b.y - pad)} ${w} ${h}" role="img" aria-labelledby="t d">` +
            `<title id="t">Split</title><desc id="d">Logotipo Split con la S partida y el punto de la i en cian.</desc>${wm.svg}</svg>`,
        w,
        h,
    };
}

/**
 * Wordmark posicionado: `left` (x) y `baseline` (y de la línea base), con alto total `height`.
 * Devuelve el grupo SVG y su ancho.
 */
function placeWordmark({ id, theme, left, baseline, height }) {
    const wm = wordmarkInner({ id, theme });
    const b = wm.bounds;
    const s = height / b.height;
    return {
        svg: `<g transform="translate(${f(left - b.x * s)} ${f(baseline)}) scale(${f(s)})">${wm.svg}</g>`,
        width: b.width * s,
    };
}

function lockupHorizontal(theme, { id = 'lh' } = {}) {
    const icon = 200;
    const gap = 44;
    const wmHeight = 150;
    const wm = wordmarkInner({ id: `${id}w`, theme });
    const b = wm.bounds;
    const s = wmHeight / b.height;
    const w = Math.round(icon + gap + b.width * s + 16);
    const h = icon;
    const body =
        `<g transform="scale(${f(icon / 512)})">${iconSquircle({ id: `${id}i` })}${symbolInner({ id: `${id}i`, theme: THEMES.onBrand })}</g>` +
        `<g transform="translate(${icon + gap - b.x * s} ${f((h - b.height * s) / 2 - b.y * s)}) scale(${f(s)})">${wm.svg}</g>`;
    return doc({ w, h, body, title: 'Split', desc: 'Logotipo horizontal: icono y nombre.' });
}

function lockupStacked(theme, { id = 'ls' } = {}) {
    const icon = 220;
    const gap = 36;
    const wmHeight = 130;
    const wm = wordmarkInner({ id: `${id}w`, theme });
    const b = wm.bounds;
    const s = wmHeight / b.height;
    const wmW = b.width * s;
    const w = Math.round(Math.max(icon, wmW) + 40);
    const h = Math.round(icon + gap + wmHeight);
    const body =
        `<g transform="translate(${f((w - icon) / 2)} 0) scale(${f(icon / 512)})">${iconSquircle({ id: `${id}i` })}${symbolInner({ id: `${id}i`, theme: THEMES.onBrand })}</g>` +
        `<g transform="translate(${f((w - wmW) / 2 - b.x * s)} ${f(icon + gap - b.y * s)}) scale(${f(s)})">${wm.svg}</g>`;
    return doc({ w, h, body, title: 'Split', desc: 'Logotipo vertical: icono sobre el nombre.' });
}

// ──────────────────────────────────────────────
// Escenas de banner
// ──────────────────────────────────────────────

function scene({ id, w, h }) {
    const diag = Math.round(w * 0.58);
    return (
        `<defs>` +
        `<linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.ink[900]}"/><stop offset="1" stop-color="${c.ink[800]}"/></linearGradient>` +
        `<radialGradient id="${id}-g1" cx="0.12" cy="0.05" r="0.7"><stop offset="0" stop-color="${c.violet[500]}" stop-opacity="0.5"/><stop offset="1" stop-color="${c.violet[500]}" stop-opacity="0"/></radialGradient>` +
        `<radialGradient id="${id}-g2" cx="0.95" cy="1" r="0.65"><stop offset="0" stop-color="${c.cyan[500]}" stop-opacity="0.32"/><stop offset="1" stop-color="${c.cyan[500]}" stop-opacity="0"/></radialGradient>` +
        `<linearGradient id="${id}-band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.violet[500]}" stop-opacity="0.16"/><stop offset="1" stop-color="${c.cyan[500]}" stop-opacity="0.1"/></linearGradient>` +
        `<pattern id="${id}-dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill="${c.text.muted}" fill-opacity="0.18"/></pattern>` +
        `</defs>` +
        `<rect width="${w}" height="${h}" fill="url(#${id}-bg)"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${id}-dots)"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${id}-g1)"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${id}-g2)"/>` +
        // Bandas diagonales: el motivo "split" de la marca
        `<polygon points="${diag},0 ${diag + 130},0 ${diag - h + 130},${h} ${diag - h},${h}" fill="url(#${id}-band)"/>` +
        `<polygon points="${diag + 170},0 ${diag + 190},0 ${diag - h + 190},${h} ${diag - h + 170},${h}" fill="${c.cyan[500]}" fill-opacity="0.22"/>`
    );
}

function pill({ x, y, text, font = 'body600', size = 22 }) {
    const padX = 22;
    const h = size + 22;
    const tw = measure(font, text, size);
    const w = tw + padX * 2;
    const t = textPath({ font, text, size, x: x + padX, y: y + h / 2 + size * 0.34, fill: c.text.primary });
    return {
        svg:
            `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${h}" rx="${h / 2}" fill="#FFFFFF" fill-opacity="0.05" stroke="${c.ink[600]}" stroke-width="1.5"/>` +
            t.svg,
        width: w,
        height: h,
    };
}

function pillRow({ x, y, items, gap = 14, size = 22 }) {
    let cx = x;
    let out = '';
    for (const text of items) {
        const p = pill({ x: cx, y, text, size });
        out += p.svg;
        cx += p.width + gap;
    }
    return { svg: out, width: cx - x - gap };
}

const FEATURE_PILLS = ['TypeScript', 'DDD · Clean Architecture', 'discord.js v14', '100+ comandos'];

/** Símbolo grande semitransparente como marca de agua. */
function watermark({ id, x, y, size, opacity = 1 }) {
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(size / 512)})" opacity="${opacity}">${symbolInner({ id, theme: THEMES.dark })}</g>`;
}

/**
 * Banner con el logotipo a la izquierda y la S grande a la derecha (README, Twitter/X).
 */
function bannerLeft({ id, w, h, title }) {
    const pad = Math.round(h * 0.26);
    const wmHeight = h * 0.4;
    const wmBaseline = h * 0.17 + wmHeight * (194 / 284); // baseline: tope del wordmark + ascendente
    const wmPlaced = placeWordmark({ id: `${id}w`, theme: THEMES.dark, left: pad, baseline: wmBaseline, height: wmHeight });
    const tagY = wmBaseline + wmHeight * (90 / 284) + h * 0.115;
    const tag = textPath({ font: 'display500', text: tokens.tagline.es, size: Math.round(h * 0.088), x: pad, y: tagY, fill: c.text.muted });
    const pills = pillRow({ x: pad, y: tagY + h * 0.07, items: FEATURE_PILLS, size: Math.round(h * 0.052) });
    const bigSize = h * 1.05;
    const body =
        scene({ id, w, h }) +
        watermark({ id: `${id}m`, x: w - bigSize * 0.98, y: (h - bigSize) / 2, size: bigSize, opacity: 0.95 }) +
        wmPlaced.svg +
        tag.svg +
        pills.svg;
    return doc({ w, h, body, title, desc: 'Banner de Split con el logotipo, el lema y las tecnologías.' });
}

/**
 * Banner centrado: icono + nombre + lema (Open Graph, GitHub, Discord).
 */
function bannerCenter({ id, w, h, title, pills = true }) {
    const icon = Math.round(h * 0.27);
    const wmHeight = Math.round(h * 0.2);
    const wm = wordmarkInner({ id: `${id}w`, theme: THEMES.dark });
    const b = wm.bounds;
    const s = wmHeight / b.height;
    const wmW = b.width * s;
    const gap = Math.round(h * 0.045);
    const rowW = icon + gap + wmW;
    const left = (w - rowW) / 2;
    const top = h * (pills ? 0.235 : 0.28);
    const tag = textPath({ font: 'display500', text: tokens.tagline.es, size: Math.round(h * 0.062), x: w / 2, y: top + icon + h * 0.1, fill: c.text.muted, anchor: 'middle' });
    const row = pills ? pillRow({ x: 0, y: 0, items: FEATURE_PILLS, size: Math.round(h * 0.036) }) : null;
    const rowSvg = row
        ? `<g transform="translate(${f((w - row.width) / 2)} ${f(top + icon + h * 0.17)})">${row.svg}</g>`
        : '';
    const body =
        scene({ id, w, h }) +
        `<g transform="translate(${f(left)} ${f(top)}) scale(${f(icon / 512)})">${iconSquircle({ id: `${id}i` })}${symbolInner({ id: `${id}i`, theme: THEMES.onBrand })}</g>` +
        `<g transform="translate(${f(left + icon + gap - b.x * s)} ${f(top + (icon - b.height * s) / 2 - b.y * s)}) scale(${f(s)})">${wm.svg}</g>` +
        tag.svg +
        rowSvg;
    return doc({ w, h, body, title, desc: 'Banner de Split con el icono, el nombre y el lema.' });
}

/** Loader animado: las dos mitades de la S se separan y se unen. */
function splitLoader({ id = 'ld' } = {}) {
    const { sPath } = require('./geometry.cjs');
    const { d1, d2 } = sPath({ cx: 256, jointY: 256, rx: 84, ry: 70 });
    const k = 512;
    const big = 2000;
    const upper = `${-big},${k + big} ${k + big},${-big} ${-big},${-big}`;
    const lower = `${-big},${k + big} ${k + big},${-big} ${big},${-big} ${big},${big} ${-big},${big}`;
    const common = 'fill="none" stroke-width="60" stroke-linecap="round" stroke-linejoin="round"';
    const anim = (from, to) =>
        `<animateTransform attributeName="transform" type="translate" values="${from};${to};${to};${from}" keyTimes="0;0.4;0.7;1" dur="1.8s" repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.2 1;0 0 1 1;0.45 0 0.2 1"/>`;
    const body =
        `<defs><clipPath id="${id}-u"><polygon points="${upper}"/></clipPath><clipPath id="${id}-l"><polygon points="${lower}"/></clipPath></defs>` +
        `<g clip-path="url(#${id}-u)"><path d="${d1}" ${common} stroke="${c.violet[300]}">${anim('-60 -60', '-7 -7')}</path></g>` +
        `<g clip-path="url(#${id}-l)"><path d="${d2}" ${common} stroke="${c.cyan[500]}">${anim('60 60', '7 7')}</path></g>`;
    return doc({ w: 512, h: 512, body, title: 'Split — cargando', desc: 'Las dos mitades de la S se separan y vuelven a unirse.' });
}

/** Separador horizontal con el corte diagonal de la marca. */
function divider({ w = 1200, h = 12 } = {}) {
    const id = 'dv';
    const mid = w / 2;
    const body =
        `<defs><linearGradient id="${id}-a" x1="0" x2="1"><stop offset="0" stop-color="${c.violet[500]}" stop-opacity="0"/><stop offset="1" stop-color="${c.violet[500]}"/></linearGradient>` +
        `<linearGradient id="${id}-b" x1="0" x2="1"><stop offset="0" stop-color="${c.cyan[500]}"/><stop offset="1" stop-color="${c.cyan[500]}" stop-opacity="0"/></linearGradient></defs>` +
        `<polygon points="0,${h - 4} ${mid - 4},${h - 4} ${mid + 6},4 0,4" fill="url(#${id}-a)"/>` +
        `<polygon points="${mid + 10},${h - 4} ${w},${h - 4} ${w},4 ${mid + 20},4" fill="url(#${id}-b)"/>`;
    return doc({ w, h, body, title: 'Separador', desc: 'Línea con el corte diagonal de Split.' });
}

/** Tile cuadrado para emojis de Discord / insignias: icono con trazo degradado sobre fondo oscuro. */
function iconTile(name, { id = 'tile', size = 128 } = {}) {
    const s = size / 128;
    const body =
        `<defs><linearGradient id="${id}-s" gradientUnits="userSpaceOnUse" x1="28" y1="28" x2="100" y2="100"><stop offset="0" stop-color="${c.violet[300]}"/><stop offset="1" stop-color="${c.cyan[500]}"/></linearGradient>` +
        `<linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.ink[700]}"/><stop offset="1" stop-color="${c.ink[800]}"/></linearGradient></defs>` +
        `<g transform="scale(${f(s)})"><rect x="3" y="3" width="122" height="122" rx="30" fill="url(#${id}-b)" stroke="${c.ink[600]}" stroke-width="3"/>` +
        `<g transform="translate(28 28) scale(3)" fill="none" stroke="url(#${id}-s)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconInner(name)}</g></g>`;
    return `<svg ${NS} width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;
}

module.exports = {
    NS,
    symbolIcon,
    symbolMark,
    wordmarkDoc,
    lockupHorizontal,
    lockupStacked,
    bannerLeft,
    bannerCenter,
    splitLoader,
    divider,
    iconTile,
};
