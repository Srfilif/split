import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { COMMANDS, COMMAND_CATEGORIES, cleanDescription, getCommand, subUsage, usageOf } from '../lib/commands';
import { FEATURES, getFeature } from '../lib/features';
import { getDictionary, locales } from '../lib/i18n';

describe('características', () => {
    test('los slugs son únicos y getFeature los encuentra', () => {
        const slugs = FEATURES.map((feature) => feature.slug);
        assert.equal(new Set(slugs).size, slugs.length);
        assert.ok(getFeature('tickets'));
        assert.equal(getFeature('no-existe'), undefined);
    });

    test('cada característica tiene textos completos en todos los idiomas', () => {
        for (const locale of locales) {
            const items = getDictionary(locale).features.items as Record<string, { name: string; highlights: string[]; steps: string[]; faq: unknown[] }>;
            for (const feature of FEATURES) {
                const item = items[feature.slug];
                assert.ok(item, `${locale}: falta ${feature.slug}`);
                assert.ok(item.highlights.length >= 3 && item.steps.length >= 2 && item.faq.length >= 1, `${locale}/${feature.slug}: contenido insuficiente`);
            }
            assert.equal(Object.keys(items).length, FEATURES.length, `${locale}: hay textos de características sin datos`);
        }
    });

    test('todos los comandos relacionados existen en el catálogo', () => {
        const missing = FEATURES.flatMap((feature) => feature.commands.filter((name) => !getCommand(name)).map((name) => `${feature.slug}:/${name}`));
        assert.deepEqual(missing, []);
    });

    test('cada icono existe en los assets de marca', () => {
        const dir = path.join(__dirname, '../public/brand/icons');
        for (const feature of FEATURES) assert.ok(fs.existsSync(path.join(dir, `${feature.icon}.svg`)), `falta el icono ${feature.icon}`);
    });
});

describe('catálogo de comandos', () => {
    test('trae comandos con nombre único, descripción y categoría', () => {
        assert.ok(COMMANDS.length > 50);
        assert.equal(new Set(COMMANDS.map((command) => command.name)).size, COMMANDS.length);
        for (const command of COMMANDS) assert.ok(command.name && command.description && command.category, command.name);
    });

    test('no expone comandos internos (owner, debug)', () => {
        assert.ok(!COMMAND_CATEGORIES.includes('owner') && !COMMAND_CATEGORIES.includes('debug'));
        assert.equal(getCommand('sendupdate'), undefined);
    });

    test('todas las categorías tienen nombre en ambos idiomas', () => {
        for (const locale of locales) {
            const labels = getDictionary(locale).commandsPage.categories as Record<string, string>;
            const missing = COMMAND_CATEGORIES.filter((category) => !labels[category]);
            assert.deepEqual(missing, [], `${locale}: categorías sin nombre`);
        }
    });

    test('cleanDescription quita el emoji inicial', () => {
        assert.equal(cleanDescription('🔨 Banea a un usuario'), 'Banea a un usuario');
        assert.equal(cleanDescription('Sin emoji'), 'Sin emoji');
    });

    test('usageOf distingue argumentos obligatorios, opcionales y subcomandos', () => {
        const ban = getCommand('ban');
        assert.ok(ban);
        assert.match(usageOf(ban), /^\/ban <\w+>/);
        const invites = getCommand('invites');
        assert.ok(invites && invites.subcommands.length === 2);
        assert.match(usageOf(invites), /^\/invites <ver\|top>$/);
        assert.match(subUsage(invites, invites.subcommands[0]!), /^\/invites ver/);
    });
});
