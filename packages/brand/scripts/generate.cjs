/**
 * Generador de la identidad de Split. Reproducible: `pnpm --filter @split/brand assets`.
 * Produce SVG + PNG de logos, iconos, favicons, banners, assets de Discord, tokens CSS, fuentes y manifiesto.
 */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const text = require('./text.cjs');
const { tokens, c, THEMES } = require('./geometry.cjs');
const { ICONS, iconSvg } = require('./icons.cjs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets');
const manifest = [];

function write(rel, content) {
    const file = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    manifest.push(rel.replace(/\\/g, '/'));
}

/** Exporta un SVG a PNG con el ancho dado (alto proporcional) o a tamaño exacto. */
async function png(rel, svg, { width, height, background } = {}) {
    const file = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let image = sharp(Buffer.from(svg), { density: 192 });
    image = width && height ? image.resize(width, height, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }) : image.resize({ width });
    if (background) image = image.flatten({ background });
    await image.png({ compressionLevel: 9 }).toFile(file);
    manifest.push(rel.replace(/\\/g, '/'));
}

async function main() {
    await text.init();
    const compose = require('./compose.cjs');
    fs.rmSync(OUT, { recursive: true, force: true });

    // ── Logos ─────────────────────────────────
    const icon = compose.symbolIcon({ id: 'ic' });
    write('logo/symbol.svg', icon);
    write('logo/symbol-mark-dark.svg', compose.symbolMark(THEMES.dark, { id: 'md' }));
    write('logo/symbol-mark-light.svg', compose.symbolMark(THEMES.light, { id: 'ml' }));
    write('logo/symbol-mono-white.svg', compose.symbolMark(THEMES.mono('#FFFFFF'), { id: 'mw' }));
    write('logo/symbol-mono-black.svg', compose.symbolMark(THEMES.mono('#000000'), { id: 'mb' }));

    const wordmarks = {
        'wordmark-dark': THEMES.dark,
        'wordmark-light': THEMES.light,
        'wordmark-mono-white': THEMES.mono('#FFFFFF'),
        'wordmark-mono-black': THEMES.mono('#000000'),
    };
    for (const [name, theme] of Object.entries(wordmarks)) write(`logo/${name}.svg`, compose.wordmarkDoc(theme, { id: name.replace(/\W/g, '') }).svg);
    write('logo/logo-horizontal-dark.svg', compose.lockupHorizontal(THEMES.dark, { id: 'hd' }));
    write('logo/logo-horizontal-light.svg', compose.lockupHorizontal(THEMES.light, { id: 'hl' }));
    write('logo/logo-stacked-dark.svg', compose.lockupStacked(THEMES.dark, { id: 'sd' }));
    write('logo/logo-stacked-light.svg', compose.lockupStacked(THEMES.light, { id: 'sl' }));

    await png('logo/symbol-1024.png', icon, { width: 1024 });
    await png('logo/symbol-mark-dark-1024.png', compose.symbolMark(THEMES.dark, { id: 'p1' }), { width: 1024 });
    await png('logo/symbol-mark-light-1024.png', compose.symbolMark(THEMES.light, { id: 'p2' }), { width: 1024 });
    await png('logo/wordmark-dark-1600.png', compose.wordmarkDoc(THEMES.dark, { id: 'p3' }).svg, { width: 1600 });
    await png('logo/wordmark-light-1600.png', compose.wordmarkDoc(THEMES.light, { id: 'p4' }).svg, { width: 1600 });
    await png('logo/logo-horizontal-dark-1600.png', compose.lockupHorizontal(THEMES.dark, { id: 'p5' }), { width: 1600 });
    await png('logo/logo-horizontal-light-1600.png', compose.lockupHorizontal(THEMES.light, { id: 'p6' }), { width: 1600 });
    await png('logo/logo-stacked-dark-1200.png', compose.lockupStacked(THEMES.dark, { id: 'p7' }), { width: 1200 });
    await png('logo/logo-stacked-light-1200.png', compose.lockupStacked(THEMES.light, { id: 'p8' }), { width: 1200 });

    // ── Favicons y app icons ──────────────────
    write('favicon/favicon.svg', icon);
    write('favicon/safari-pinned-tab.svg', compose.symbolMark(THEMES.mono('#000000'), { id: 'sp' }));
    for (const size of [16, 32, 48]) await png(`favicon/favicon-${size}.png`, icon, { width: size });
    await png('favicon/apple-touch-icon.png', compose.symbolIcon({ id: 'ap', fullBleed: true }), { width: 180 });
    await png('favicon/icon-192.png', icon, { width: 192 });
    await png('favicon/icon-512.png', icon, { width: 512 });
    await png('favicon/maskable-512.png', compose.symbolIcon({ id: 'mk', fullBleed: true }), { width: 512 });
    write(
        'favicon/site.webmanifest',
        JSON.stringify(
            {
                name: 'Split',
                short_name: 'Split',
                description: tokens.tagline.es,
                theme_color: c.ink[900],
                background_color: c.ink[900],
                display: 'standalone',
                icons: [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            null,
            2,
        ),
    );

    // ── Banners y social ──────────────────────
    const banners = {
        'banners/readme-banner': compose.bannerLeft({ id: 'b1', w: 1600, h: 420, title: 'Split — banner' }),
        'banners/twitter-header': compose.bannerLeft({ id: 'b2', w: 1500, h: 500, title: 'Split — cabecera' }),
        'banners/github-social-preview': compose.bannerCenter({ id: 'b3', w: 1280, h: 640, title: 'Split — GitHub' }),
        'banners/og-image': compose.bannerCenter({ id: 'b4', w: 1200, h: 630, title: 'Split — Open Graph' }),
        'banners/discord-banner': compose.bannerCenter({ id: 'b5', w: 960, h: 540, title: 'Split — Discord', pills: false }),
    };
    for (const [rel, svg] of Object.entries(banners)) {
        write(`${rel}.svg`, svg);
        const w = Number(/width="(\d+)"/.exec(svg)?.[1]);
        await png(`${rel}.png`, svg, { width: w });
    }

    // ── Discord ───────────────────────────────
    const avatar = compose.symbolIcon({ id: 'av', fullBleed: true });
    await png('discord/avatar-512.png', avatar, { width: 512 });
    await png('discord/avatar-1024.png', avatar, { width: 1024 });
    await png('discord/embed-footer-64.png', icon, { width: 64 });
    for (const name of Object.keys(ICONS)) {
        const tile = compose.iconTile(name, { id: `t-${name}`, size: 128 });
        write(`discord/emoji/${name}.svg`, tile);
        await png(`discord/emoji/${name}.png`, tile, { width: 128 });
    }

    // ── Iconos de módulos (currentColor + colores fijos) ──
    for (const name of Object.keys(ICONS)) write(`icons/${name}.svg`, iconSvg(name));
    write('icons/index.json', JSON.stringify(Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, v.label])), null, 2));

    // ── Animación y separadores ───────────────
    write('animated/split-loader.svg', compose.splitLoader());
    write('animated/divider.svg', compose.divider());

    // ── Tokens CSS ────────────────────────────
    write('tokens.css', buildTokensCss());
    write('theme.css', buildThemeCss());

    // ── Fuentes (OFL) ─────────────────────────
    copyFonts();

    fs.writeFileSync(path.join(ROOT, 'brand-guide.html'), require('./guide.cjs').build());
    write('manifest.json', JSON.stringify({ generated: manifest.length, files: manifest }, null, 2));
    console.log(`Brand: ${manifest.length} archivos en ${path.relative(process.cwd(), OUT)}`);
}

function buildTokensCss() {
    const lines = [];
    const walk = (obj, prefix) => {
        for (const [k, v] of Object.entries(obj)) {
            if (typeof v === 'string') lines.push(`  --split-${prefix}${k}: ${v};`);
            else walk(v, `${prefix}${k}-`);
        }
    };
    walk(tokens.colors, '');
    lines.push(`  --split-gradient-brand: ${tokens.gradients.brand};`);
    lines.push(`  --split-gradient-glow: ${tokens.gradients.glow};`);
    for (const [k, v] of Object.entries(tokens.radius)) lines.push(`  --split-radius-${k}: ${v}px;`);
    for (const [k, t] of Object.entries(tokens.typography)) lines.push(`  --split-font-${k}: '${t.family}', ${k === 'mono' ? 'ui-monospace, monospace' : 'system-ui, sans-serif'};`);
    return `/* Generado por @split/brand — no editar a mano (edita tokens.json). */\n:root {\n${lines.join('\n')}\n}\n`;
}

/** Tema para Tailwind v4 (`@theme`): nombres semánticos de la marca. */
function buildThemeCss() {
    const k = tokens.colors;
    return `/* Generado por @split/brand. Uso: @import "@split/brand/assets/theme.css"; (Tailwind v4) */
@theme {
  --color-brand: ${k.violet[500]};
  --color-brand-strong: ${k.violet[600]};
  --color-brand-soft: ${k.violet[300]};
  --color-accent: ${k.cyan[500]};
  --color-ink: ${k.ink[900]};
  --color-surface: ${k.ink[800]};
  --color-elevated: ${k.ink[700]};
  --color-line: ${k.ink[600]};
  --color-fg: ${k.text.primary};
  --color-muted: ${k.text.muted};
  --color-success: ${k.semantic.success};
  --color-warning: ${k.semantic.warning};
  --color-danger: ${k.semantic.danger};
  --color-info: ${k.semantic.info};
  --font-display: '${tokens.typography.display.family}', system-ui, sans-serif;
  --font-sans: '${tokens.typography.body.family}', system-ui, sans-serif;
  --font-mono: '${tokens.typography.mono.family}', ui-monospace, monospace;
}
`;
}

function copyFonts() {
    const families = [
        ['space-grotesk', [500, 700]],
        ['inter', [400, 500, 600]],
        ['jetbrains-mono', [400, 600]],
    ];
    for (const [pkg, weights] of families) {
        const dir = path.dirname(require.resolve(`@fontsource/${pkg}/package.json`, { paths: [ROOT] }));
        for (const w of weights) {
            for (const ext of ['woff2', 'woff']) {
                const name = `${pkg}-latin-${w}-normal.${ext}`;
                write(`fonts/${name}`, fs.readFileSync(path.join(dir, 'files', name)));
            }
        }
        const license = path.join(dir, 'LICENSE');
        if (fs.existsSync(license)) write(`fonts/${pkg}-LICENSE.txt`, fs.readFileSync(license));
    }
    write(
        'fonts/fonts.css',
        [
            ['Space Grotesk', 'space-grotesk', [500, 700]],
            ['Inter', 'inter', [400, 500, 600]],
            ['JetBrains Mono', 'jetbrains-mono', [400, 600]],
        ]
            .flatMap(([family, pkg, weights]) =>
                weights.map(
                    (w) =>
                        `@font-face { font-family: '${family}'; font-weight: ${w}; font-style: normal; font-display: swap; ` +
                        `src: url('./${pkg}-latin-${w}-normal.woff2') format('woff2'), url('./${pkg}-latin-${w}-normal.woff') format('woff'); }`,
                ),
            )
            .join('\n') + '\n',
    );
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
