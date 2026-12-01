/**
 * Genera `brand-guide.html`: guía de marca visual y autocontenida (abre el archivo en el navegador).
 */
const fs = require('node:fs');
const path = require('node:path');
const { tokens, c } = require('./geometry.cjs');
const { ICONS, iconSvg } = require('./icons.cjs');

const ROOT = path.join(__dirname, '..');
const asset = (rel) => fs.readFileSync(path.join(ROOT, 'assets', rel), 'utf8');

function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
function ratio(a, b) {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

function swatch(name, hex, note = '') {
    const onInk = ratio(hex, c.ink[900]);
    const onWhite = ratio(hex, '#FFFFFF');
    const fg = onWhite >= onInk ? '#FFFFFF' : c.ink[900];
    return `<div class="sw"><div class="chip" style="background:${hex};color:${fg}"><b>${name}</b><span>${hex}</span></div>
    <small>${note}${note ? ' · ' : ''}sobre fondo oscuro ${onInk.toFixed(1)}:1 · sobre blanco ${onWhite.toFixed(1)}:1</small></div>`;
}

function build() {
    const k = c;
    const palette = [
        ['Violeta 500 · Primario', k.violet[500], 'color de marca, enlaces y acentos'],
        ['Violeta 600 · Botón', k.violet[600], 'fondo de botones con texto blanco (AA)'],
        ['Violeta 300 · Suave', k.violet[300], 'mitad superior de la S sobre oscuro'],
        ['Violeta 700 · Profundo', k.violet[700], 'sombras y degradados'],
        ['Cian 500 · Acento', k.cyan[500], 'mitad inferior de la S, punto de la i'],
        ['Cian 700 · Acento (claro)', k.cyan[700], 'acento sobre fondos claros'],
        ['Ink 900 · Fondo', k.ink[900], 'fondo principal'],
        ['Ink 800 · Superficie', k.ink[800], 'tarjetas y paneles'],
        ['Ink 700 · Elevado', k.ink[700], 'elementos elevados'],
        ['Ink 600 · Línea', k.ink[600], 'bordes y separadores'],
        ['Texto', k.text.primary, 'texto principal'],
        ['Texto atenuado', k.text.muted, 'texto secundario'],
    ];
    const semantic = Object.entries(k.semantic).map(([n, v]) => swatch(n, v, 'estado'));
    const iconGrid = Object.entries(ICONS)
        .map(([key, v]) => `<figure>${iconSvg(key, { size: 32 })}<figcaption>${v.label}<code>${key}</code></figcaption></figure>`)
        .join('');
    const emoji = Object.keys(ICONS).map((n) => `<img src="assets/discord/emoji/${n}.png" width="56" height="56" alt="${n}" loading="lazy"/>`).join('');

    const css = `
@import url('assets/fonts/fonts.css');
:root{${Object.entries({ ink: k.ink[900], surface: k.ink[800], elev: k.ink[700], line: k.ink[600], fg: k.text.primary, muted: k.text.muted, brand: k.violet[500], accent: k.cyan[500] }).map(([a, b]) => `--${a}:${b}`).join(';')}}
*{box-sizing:border-box}body{margin:0;background:var(--ink);color:var(--fg);font:16px/1.6 'Inter',system-ui,sans-serif}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}header.hero{padding:72px 0 40px;background:radial-gradient(ellipse at 20% 0%,rgba(124,92,255,.35),transparent 60%),radial-gradient(ellipse at 100% 100%,rgba(34,211,238,.18),transparent 55%)}
h1,h2,h3{font-family:'Space Grotesk',sans-serif;letter-spacing:-.01em;margin:0}h1{font-size:44px;font-weight:700}h2{font-size:30px;margin:64px 0 8px;font-weight:700}h3{font-size:18px;margin:28px 0 10px;font-weight:500;color:var(--muted)}
p{color:var(--muted);max-width:68ch}code{font-family:'JetBrains Mono',monospace;font-size:12px;background:var(--elev);padding:2px 6px;border-radius:6px;color:var(--fg)}
.grid{display:grid;gap:16px}.g2{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}.g3{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.g4{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.panel{border:1px solid var(--line);border-radius:20px;padding:32px;display:flex;align-items:center;justify-content:center;min-height:160px}.panel.dark{background:var(--surface)}.panel.light{background:#fff}.panel.brand{background:linear-gradient(135deg,#7C5CFF,#5538CC)}
.panel svg{max-width:100%;height:auto;max-height:150px}.cap{font-size:13px;color:var(--muted);margin-top:8px}
.sw .chip{border-radius:16px;padding:18px;height:110px;display:flex;flex-direction:column;justify-content:space-between;font-family:'Space Grotesk';border:1px solid rgba(255,255,255,.08)}.sw .chip span{font-family:'JetBrains Mono';font-size:13px}.sw small{color:var(--muted);font-size:12px;display:block;margin-top:6px}
.icons{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:12px}.icons figure{margin:0;border:1px solid var(--line);background:var(--surface);border-radius:16px;padding:16px;text-align:center;color:var(--fg)}.icons svg{stroke:url(#g)}.icons figcaption{font-size:12px;color:var(--muted);margin-top:8px;display:flex;flex-direction:column;gap:4px;align-items:center}
.type{border:1px solid var(--line);border-radius:20px;padding:24px;background:var(--surface)}.type .d{font-family:'Space Grotesk';font-size:44px;font-weight:700}.type .b{font-size:18px}.type .m{font-family:'JetBrains Mono';font-size:15px;color:var(--accent)}
img.ban{width:100%;border-radius:20px;border:1px solid var(--line);display:block}.emoji{display:flex;flex-wrap:wrap;gap:10px}.dd{display:grid;grid-template-columns:1fr 1fr;gap:16px}.do,.dont{border-radius:16px;padding:18px;border:1px solid var(--line);background:var(--surface)}.do b{color:#34D399}.dont b{color:#F87171}ul{color:var(--muted);padding-left:20px}
footer{padding:48px 0;color:var(--muted);font-size:14px;border-top:1px solid var(--line);margin-top:64px}
`;

    return `<!doctype html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Split — Guía de marca</title><link rel="icon" href="assets/favicon/favicon.svg"/><style>${css}</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${k.violet[300]}"/><stop offset="1" stop-color="${k.cyan[500]}"/></linearGradient></defs></svg>
<header class="hero"><div class="wrap">${asset('logo/logo-horizontal-dark.svg').replace('width="', 'style="max-width:100%;height:auto" width="')}
<h1 style="margin-top:28px">Guía de marca</h1><p>${tokens.tagline.es}<br/>${tokens.tagline.en}</p></div></header>
<main class="wrap">

<h2>Concepto</h2><p><b>Split</b> es dividir para multiplicar: una S cortada en diagonal cuyas dos mitades se desplazan, una violeta y otra cian. El corte es el motivo central de toda la marca: aparece en el logo, en los banners (bandas diagonales), en los separadores y en la animación de carga. Tono: claro, directo, técnico pero cercano.</p>

<h2>Logotipo</h2><p>El símbolo es una S de dos arcos elípticos tangentes, recortada por una diagonal y con las mitades separadas. El wordmark está dibujado con trazos de terminal redondeado; la S repite el corte y el punto de la <i>i</i> toma el cian.</p>
<div class="grid g2"><div><div class="panel dark">${asset('logo/symbol.svg').replace('width="512" height="512"', 'width="140" height="140"')}</div><div class="cap">Icono de aplicación (avatar, favicon)</div></div>
<div><div class="panel dark">${asset('logo/symbol-mark-dark.svg').replace('width="512" height="512"', 'width="140" height="140"')}</div><div class="cap">Símbolo sobre fondo oscuro</div></div>
<div><div class="panel light">${asset('logo/symbol-mark-light.svg').replace('width="512" height="512"', 'width="140" height="140"')}</div><div class="cap">Símbolo sobre fondo claro</div></div>
<div><div class="panel dark">${asset('logo/wordmark-dark.svg')}</div><div class="cap">Wordmark (oscuro)</div></div>
<div><div class="panel light">${asset('logo/wordmark-light.svg')}</div><div class="cap">Wordmark (claro)</div></div>
<div><div class="panel dark">${asset('logo/logo-stacked-dark.svg')}</div><div class="cap">Lockup vertical</div></div></div>

<h3>Uso</h3><div class="dd"><div class="do"><b>Sí</b><ul><li>Espacio libre alrededor igual a la altura del punto de la <i>i</i> (≈ ¼ del alto del símbolo).</li><li>Tamaño mínimo: símbolo 16 px · wordmark 80 px de ancho.</li><li>Versión monocroma (blanco o negro) cuando no hay color.</li><li>Fondos oscuros <code>ink-900</code> o claros con la variante <i>light</i>.</li></ul></div>
<div class="dont"><b>No</b><ul><li>Estirar, rotar o cambiar las proporciones del corte.</li><li>Cambiar los colores de las mitades o invertirlos.</li><li>Añadir sombras, contornos o efectos al logotipo.</li><li>Colocarlo sobre fondos de bajo contraste o imágenes cargadas.</li></ul></div></div>

<h2>Color</h2><p>Fondo oscuro por defecto (es un producto de Discord). El violeta es la marca; el cian es el acento y la segunda mitad de la S. Todos los pares de texto cumplen WCAG AA (verificado por tests).</p>
<div class="grid g3">${palette.map(([n, h, note]) => swatch(n, h, note)).join('')}</div>
<h3>Semánticos</h3><div class="grid g4">${semantic.join('')}</div>
<h3>Degradado de marca</h3><div style="height:90px;border-radius:16px;background:${tokens.gradients.brand}"></div><p class="cap"><code>${tokens.gradients.brand}</code></p>
<h3>Colores de embeds en Discord</h3><div class="grid g4">${Object.entries(tokens.discordEmbeds).map(([n, v]) => `<div class="sw"><div class="chip" style="background:${v};color:${ratio(v, '#FFFFFF') >= ratio(v, k.ink[900]) ? '#fff' : k.ink[900]}"><b>${n}</b><span>${v}</span></div></div>`).join('')}</div>

<h2>Tipografía</h2><p>Tres familias libres (SIL OFL), incluidas en <code>assets/fonts</code> y servidas con <code>fonts.css</code>.</p>
<div class="grid g3"><div class="type"><div class="d">Aa Split</div><p><b>Space Grotesk</b> · títulos y lemas · 500/700</p></div><div class="type"><div class="b">Comunidades que se organizan solas. Moderación, niveles, economía y más.</div><p><b>Inter</b> · texto e interfaz · 400/500/600</p></div><div class="type"><div class="m">/poll crear pregunta:¿Pizza?</div><p><b>JetBrains Mono</b> · comandos y código · 400/600</p></div></div>

<h2>Iconos</h2><p>${Object.keys(ICONS).length} iconos en rejilla de 24 px, trazo 2, terminales redondeados y <code>currentColor</code>: un icono por módulo del bot.</p>
<div class="icons">${iconGrid}</div>

<h2>Banners y social</h2>
<div class="grid g2"><div><img class="ban" src="assets/banners/readme-banner.svg" alt="Banner README"/><div class="cap">README · 1600×420</div></div><div><img class="ban" src="assets/banners/github-social-preview.svg" alt="GitHub"/><div class="cap">GitHub social preview · 1280×640 (también Open Graph 1200×630)</div></div>
<div><img class="ban" src="assets/banners/discord-banner.svg" alt="Discord"/><div class="cap">Banner del perfil de Discord · 960×540</div></div><div><img class="ban" src="assets/banners/twitter-header.svg" alt="X"/><div class="cap">Cabecera de X/Twitter · 1500×500</div></div></div>

<h2>Discord</h2><p>Avatar: <code>assets/discord/avatar-512.png</code> (cuadrado completo; Discord lo recorta en círculo y la S queda dentro de la zona segura). Banner: <code>assets/banners/discord-banner.png</code>. Icono de pie de embed: <code>assets/discord/embed-footer-64.png</code>. Emojis de módulos (128 px) listos para subir:</p>
<div class="emoji">${emoji}</div>

<h2>Voz y tono</h2><ul><li><b>Claro y directo:</b> frases cortas, verbos de acción («Crea», «Activa», «Cierra»).</li><li><b>Cercano, no infantil:</b> tuteo, humor ligero, sin exceso de emojis (uno por mensaje como mucho).</li><li><b>Útil primero:</b> el error dice qué pasó y cómo arreglarlo.</li><li><b>Bilingüe:</b> español por defecto, inglés según el idioma del servidor.</li></ul>

<h2>Movimiento</h2><div class="panel dark" style="max-width:340px"><img src="assets/animated/split-loader.svg" width="120" height="120" alt="Cargando"/></div><p class="cap"><code>assets/animated/split-loader.svg</code> — las mitades de la S se separan y se unen (1.8 s).</p>
</main><footer><div class="wrap">Generado por <code>pnpm --filter @split/brand assets</code> · fuente: <code>packages/brand/tokens.json</code> · © Split</div></footer></body></html>`;
}

module.exports = { build };
