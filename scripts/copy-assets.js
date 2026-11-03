/**
 * scripts/copy-assets.js
 * Copia a dist/ los ficheros que tsc no emite pero el bot necesita en runtime:
 * frontend del dashboard, config, updates y datos. Solo se ejecuta en el build.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const ASSET_DIRS = [
    'src/dashboard/public',
    'src/config',
    'src/updates',
    'src/data',
];

for (const dir of ASSET_DIRS) {
    const from = path.join(ROOT, dir);
    const to = path.join(DIST, path.relative('src', dir));
    if (!fs.existsSync(from)) continue;
    fs.cpSync(from, to, { recursive: true });
    console.log(`assets: ${dir} -> ${path.relative(ROOT, to)}`);
}
