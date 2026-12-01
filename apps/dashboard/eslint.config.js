// Config compartida + globals de navegador para el frontend.
import globals from 'globals';
import shared from '@split/eslint-config';

export default [
    ...shared,
    {
        files: ['src/**/*.{ts,tsx}'],
        languageOptions: {
            globals: { ...globals.browser },
        },
    },
];
