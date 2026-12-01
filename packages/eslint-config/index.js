const js = require('@eslint/js');
const globals = require('globals');
const tseslint = require('typescript-eslint');

module.exports = [
    {
        ignores: [
            'node_modules/**',
            'database/**',       // SQLite legado / generados
            'logs/**',           // salida del logger
            'coverage/**',
            'dist/**',           // salida de tsc
            '.next/**',          // salida de Next.js
            'out/**',            // export estático de Next.js
            '*.config.js',       // el propio config y prisma.config.ts
        ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'commonjs',
            globals: {
                ...globals.node,
            },
        },
        rules: {
            // ── Errores reales ──────────────────────────────────
            'no-async-promise-executor': 'error',
            'no-await-in-loop': 'off',          // patrones de DB secuenciales son intencionales
            'no-cond-assign': 'error',
            'no-constant-binary-expression': 'error',
            'no-constructor-return': 'error',
            'no-duplicate-imports': 'error',
            'no-self-compare': 'error',
            'no-template-curly-in-string': 'warn',
            'no-unmodified-loop-condition': 'warn',
            'no-unreachable-loop': 'error',
            'no-use-before-define': ['error', { functions: false, classes: false, variables: true }],
            'no-promise-executor-return': 'error',
            'no-empty': ['error', { allowEmptyCatch: true }], // los catch vacíos intencionales ya usan .catch(() => {})

            // ── Calidad ─────────────────────────────────────────
            'eqeqeq': ['error', 'smart'],
            'prefer-const': 'warn',
            'no-var': 'error',
            'object-shorthand': ['warn', 'properties'],
            'prefer-template': 'warn',
            'no-useless-concat': 'warn',

            // ── Estilo (no invasivo, se respeta el código existente) ──
            'no-unused-vars': ['error', {
                argsIgnorePattern: '^_',
                varsIgnorePattern: '^_',
                caughtErrorsIgnorePattern: '^_',   // catch (_) {} es convención aceptada
                ignoreRestSiblings: true,          // destructuring para omitir props (ej. delete de password)
            }],
            'no-console': 'off',                // el bot usa Logger, pero en tests/scripts es válido
            'capitalized-comments': 'off',
        },
    },
    {
        // Tests: permiten console, timers y globals de node:test
        files: ['tests/**/*.js', '**/*.test.js'],
        languageOptions: {
            globals: {
                ...globals.node,
            },
        },
        rules: {
            'no-console': 'off',
        },
    },
    {
        // Frontend del dashboard: scripts clásicos con globals de navegador
        files: ['src/dashboard/public/**/*.js'],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'script',
            globals: {
                ...globals.browser,
            },
        },
    },
    {
        // TypeScript: el chequeo de tipos lo hace tsc, no no-undef
        files: ['**/*.ts', '**/*.tsx'],
        rules: {
            'no-undef': 'off',
            // Las versiones base no entienden TS: valen las del plugin
            // (el bloque general las re-activa si no se apagan aquí).
            'no-unused-vars': 'off',
            'no-duplicate-imports': 'off',
            // Equivalente práctico de verbatimModuleSyntax (incompatible con CJS+NodeNext).
            // consistent-type-exports se omite: exige lint con información de tipos.
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/no-unused-vars': ['error', {
                argsIgnorePattern: '^_',
                varsIgnorePattern: '^_',
                caughtErrorsIgnorePattern: '^_',
                ignoreRestSiblings: true,
            }],
        },
    },
    {
        // JavaScript: reglas base con las convenciones del proyecto
        // (el preset TS las pisa si no se restauran aquí)
        files: ['**/*.js'],
        rules: {
            '@typescript-eslint/no-require-imports': 'off',
            '@typescript-eslint/no-unused-vars': 'off',
            'no-unused-vars': ['error', {
                argsIgnorePattern: '^_',
                varsIgnorePattern: '^_',
                caughtErrorsIgnorePattern: '^_',
                ignoreRestSiblings: true,
            }],
            // require('crypto') y similares ensombrecen el global: idiomático en CJS
            'no-redeclare': ['error', { builtinGlobals: false }],
        },
    },
];
