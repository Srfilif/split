/**
 * Exporta el catálogo público de comandos (nombre, descripción, argumentos, permisos) a un JSON
 * que usa la landing, sin depender de la API ni del bot en ejecución.
 *   pnpm --filter @split/bot commands:export
 * La landing incluye un test que falla si este fichero queda desactualizado.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PermissionsBitField } from 'discord.js';
import { loadModule, isModuleFile } from '../src/utils/load-module.js';

const OPTION_TYPES: Record<number, string> = {
    3: 'string',
    4: 'integer',
    5: 'boolean',
    6: 'user',
    7: 'channel',
    8: 'role',
    9: 'mentionable',
    10: 'number',
    11: 'attachment',
};

/** Carpetas de comandos que no se muestran públicamente. */
const HIDDEN_CATEGORIES = new Set(['owner', 'debug']);

interface RawOption {
    type: number;
    name: string;
    description: string;
    required?: boolean;
    choices?: Array<{ name: string; value: string | number }>;
    min_value?: number;
    max_value?: number;
    options?: RawOption[];
}

function mapOption(option: RawOption) {
    return {
        name: option.name,
        description: option.description,
        type: OPTION_TYPES[option.type] ?? 'string',
        required: option.required === true,
        ...(option.choices?.length ? { choices: option.choices.map((choice) => ({ name: String(choice.name), value: choice.value })) } : {}),
        ...(option.min_value !== undefined ? { min: option.min_value } : {}),
        ...(option.max_value !== undefined ? { max: option.max_value } : {}),
    };
}

export function buildCatalog(commandsDir: string) {
    const folders = fs.readdirSync(commandsDir).filter((entry) => fs.statSync(path.join(commandsDir, entry)).isDirectory());
    const commands: Array<Record<string, unknown>> = [];

    for (const folder of folders.sort()) {
        if (HIDDEN_CATEGORIES.has(folder)) continue;
        const files = fs.readdirSync(path.join(commandsDir, folder)).filter(isModuleFile).sort();
        for (const file of files) {
            const command = loadModule(path.join(commandsDir, folder, file));
            if (!command?.data || !command.execute) continue;
            const json = command.data.toJSON() as RawOption & { default_member_permissions?: string | null };
            const raw = json.options ?? [];
            const subcommands = raw
                .filter((option) => option.type === 1)
                .map((sub) => ({ name: sub.name, description: sub.description, options: (sub.options ?? []).map(mapOption) }));
            commands.push({
                name: json.name,
                description: json.description,
                category: folder,
                options: raw.filter((option) => option.type > 2).map(mapOption),
                subcommands,
                permissions: json.default_member_permissions
                    ? new PermissionsBitField(BigInt(json.default_member_permissions)).toArray()
                    : [],
            });
        }
    }
    commands.sort((a, b) => String(a.category).localeCompare(String(b.category)) || String(a.name).localeCompare(String(b.name)));
    return { commands };
}

if (require.main === module) {
    const out = path.join(__dirname, '../../landing/data/commands.json');
    const catalog = buildCatalog(path.join(__dirname, '../src/commands'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, `${JSON.stringify(catalog, null, 2)}\n`);
    process.stdout.write(`Exportados ${catalog.commands.length} comandos a ${path.relative(process.cwd(), out)}\n`);
}
