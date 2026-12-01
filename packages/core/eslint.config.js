// Config compartida del monorepo (ver packages/eslint-config) + fronteras de capas DDD.
const base = require('@split/eslint-config');

const restrict = (patterns) => ({
    'no-restricted-imports': ['error', { patterns: [{ group: patterns, message: 'Viola la regla de dependencias de Clean Architecture.' }] }],
});

module.exports = [
    ...base,
    {
        // Dominio: puro. No conoce aplicación, infraestructura, Prisma ni Discord.
        files: ['src/*/domain/**/*.ts'],
        rules: restrict(['**/application/**', '**/infrastructure/**', '@prisma/*', 'discord.js', 'ioredis', 'bullmq']),
    },
    {
        // Aplicación: orquesta dominio a través de puertos; sin infraestructura ni frameworks.
        files: ['src/*/application/**/*.ts'],
        rules: restrict(['**/infrastructure/**', '@prisma/*', 'discord.js', 'ioredis', 'bullmq']),
    },
];
