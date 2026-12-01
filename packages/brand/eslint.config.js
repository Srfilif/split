// Config compartida del monorepo (ver packages/eslint-config).
// Los scripts del generador de assets son CommonJS de build, fuera del alcance del lint de TypeScript.
const base = require('@split/eslint-config');

module.exports = [{ ignores: ['scripts/**', 'assets/**', 'brand-guide.html'] }, ...base];
