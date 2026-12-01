// Config compartida del monorepo (ver packages/eslint-config).
const base = require('@split/eslint-config');

module.exports = [
    ...base,
    {
        // Deuda de la migración JS→TS: `any` se reporta como aviso y se reduce por carpeta.
        files: ['**/*.ts'],
        rules: { '@typescript-eslint/no-explicit-any': 'warn' },
    },
];
