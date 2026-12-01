/** Copia los assets de marca a las apps web. Uso: `pnpm --filter @split/brand sync`. */
const fs = require('node:fs');
const path = require('node:path');

const A = path.join(__dirname, '..', 'assets');
const APPS = path.join(__dirname, '..', '..', '..', 'apps');

function copy(src, dest) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(A, src), dest);
}

const targets = [
    { pub: path.join(APPS, 'dashboard', 'public'), css: path.join(APPS, 'dashboard', 'src', 'brand') },
    { pub: path.join(APPS, 'landing', 'public'), css: path.join(APPS, 'landing', 'app', 'brand') },
];

for (const { pub, css } of targets) {
    for (const f of fs.readdirSync(path.join(A, 'favicon'))) copy(`favicon/${f}`, path.join(pub, f));
    copy('discord/embed-footer-64.png', path.join(pub, 'brand', 'embed-footer-64.png'));
    copy('logo/symbol.svg', path.join(pub, 'brand', 'symbol.svg'));
    copy('logo/logo-horizontal-dark.svg', path.join(pub, 'brand', 'logo-horizontal.svg'));
    copy('banners/og-image.png', path.join(pub, 'og-image.png'));
    for (const f of fs.readdirSync(path.join(A, 'icons'))) {
        if (f.endsWith('.svg')) copy(`icons/${f}`, path.join(pub, 'brand', 'icons', f));
    }
    copy('tokens.css', path.join(css, 'tokens.css'));
    for (const f of fs.readdirSync(path.join(A, 'fonts'))) {
        if (/\.(woff2?|css)$/.test(f)) copy(`fonts/${f}`, path.join(css, 'fonts', f));
    }
}
console.log('brand sync ok');
