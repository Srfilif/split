import catalog from '../data/commands.json';

export interface CommandOption {
    name: string;
    description: string;
    type: string;
    required: boolean;
    choices?: Array<{ name: string; value: string | number }>;
    min?: number;
    max?: number;
}

export interface CommandSub {
    name: string;
    description: string;
    options: CommandOption[];
}

export interface CommandInfo {
    name: string;
    description: string;
    category: string;
    options: CommandOption[];
    subcommands: CommandSub[];
    permissions: string[];
}

/** Catálogo generado por `pnpm --filter @split/bot commands:export`. */
export const COMMANDS = (catalog as { commands: CommandInfo[] }).commands;

export const COMMAND_CATEGORIES: readonly string[] = [...new Set(COMMANDS.map((command) => command.category))];

/** Quita el emoji inicial de las descripciones heredadas: el sitio busca un tono sobrio. */
export function cleanDescription(text: string): string {
    return text.replace(/^[\p{Extended_Pictographic}\p{Emoji_Presentation}️‍\s]+/u, '').trim();
}

/** Línea de uso: `/ban <usuario> [motivo]` o `/invites <ver|top>`. */
export function usageOf(command: CommandInfo): string {
    if (command.subcommands.length > 0) return `/${command.name} <${command.subcommands.map((sub) => sub.name).join('|')}>`;
    const args = command.options.map((option) => (option.required ? `<${option.name}>` : `[${option.name}]`));
    return [`/${command.name}`, ...args].join(' ');
}

export function subUsage(command: CommandInfo, sub: CommandSub): string {
    const args = sub.options.map((option) => (option.required ? `<${option.name}>` : `[${option.name}]`));
    return [`/${command.name} ${sub.name}`, ...args].join(' ');
}

export function getCommand(name: string): CommandInfo | undefined {
    return COMMANDS.find((command) => command.name === name);
}
