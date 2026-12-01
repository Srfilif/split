// Config compartida + globals de navegador para el frontend.
const globals = require('globals');

module.exports = [
    ...require('@split/eslint-config'),
    {
        files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'lib/**/*.ts'],
        languageOptions: {
            globals: { ...globals.browser },
        },
    },
];
