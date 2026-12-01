/**
 * Texto → trazados SVG con opentype.js, para que logos y banners no dependan de fuentes instaladas.
 * Las fuentes salen de @fontsource (OFL), las mismas que usa la marca en la web.
 */
const fs = require('node:fs');
const path = require('node:path');

const FILES = {
    display500: '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff',
    display700: '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff',
    body400: '@fontsource/inter/files/inter-latin-400-normal.woff',
    body600: '@fontsource/inter/files/inter-latin-600-normal.woff',
    mono600: '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff',
};

const cache = new Map();
let opentype = null;

async function init() {
    const mod = await import('opentype.js');
    opentype = mod.default ?? mod;
}

function load(key) {
    if (cache.has(key)) return cache.get(key);
    const file = require.resolve(FILES[key], { paths: [path.join(__dirname, '..')] });
    const buf = fs.readFileSync(file);
    const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    cache.set(key, font);
    return font;
}

/** Glifos con su avance (px) y su kerning, sin pasar por el motor de shaping (que falla con algunas tablas GSUB). */
function layout(key, text, size, letterSpacing) {
    const font = load(key);
    const scale = size / font.unitsPerEm;
    const glyphs = [...text].map((ch) => font.charToGlyph(ch));
    let x = 0;
    const placed = [];
    glyphs.forEach((glyph, i) => {
        placed.push({ glyph, x });
        let kern = 0;
        try {
            if (glyphs[i + 1]) kern = font.getKerningValue(glyph, glyphs[i + 1]) * scale;
        } catch {
            kern = 0;
        }
        x += glyph.advanceWidth * scale + kern + letterSpacing * size;
    });
    return { placed, width: x - (text.length > 0 ? letterSpacing * size : 0) };
}

/** Ancho en px del texto con ese tamaño. */
function measure(key, text, size, letterSpacing = 0) {
    return layout(key, text, size, letterSpacing).width;
}

/**
 * Path del texto. `anchor`: 'start' | 'middle' | 'end'. `y` es la línea base.
 * Devuelve el elemento <path> y el ancho.
 */
function textPath({ font, text, size, x, y, fill, anchor = 'start', letterSpacing = 0, opacity }) {
    const { placed, width } = layout(font, text, size, letterSpacing);
    const startX = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
    const d = placed.map((p) => p.glyph.getPath(startX + p.x, y, size).toPathData(2)).join('');
    const op = opacity !== undefined ? ` fill-opacity="${opacity}"` : '';
    return { svg: `<path d="${d}" fill="${fill}"${op}/>`, width };
}

module.exports = { init, measure, textPath, FILES };
