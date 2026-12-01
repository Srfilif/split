import type { UseCase } from '../../shared/application/use-case.js';
import type { CustomCommandData, CustomCommandRepository } from '../domain/ports.js';
import {
    MAX_COMMANDS_PER_GUILD,
    MAX_RESPONSE_LENGTH,
    extractTrigger,
    normalizeName,
    renderResponse,
    type RenderContext,
} from '../domain/rules.js';

export type CustomCommandError =
    | 'INVALID_NAME'
    | 'RESERVED_NAME'
    | 'EMPTY_RESPONSE'
    | 'RESPONSE_TOO_LONG'
    | 'LIMIT_REACHED'
    | 'ALREADY_EXISTS'
    | 'NOT_FOUND';

export type CommandResult<T> = { ok: true; value: T } | { ok: false; error: CustomCommandError };

export interface CreateCustomCommandInput {
    guildId: string;
    name: string;
    response: string;
    createdBy: string;
}

export class CreateCustomCommandUseCase implements UseCase<CreateCustomCommandInput, CommandResult<CustomCommandData>> {
    private readonly commands: CustomCommandRepository;

    public constructor(commands: CustomCommandRepository) {
        this.commands = commands;
    }

    public async execute(input: CreateCustomCommandInput): Promise<CommandResult<CustomCommandData>> {
        const name = normalizeName(input.name);
        if (!name.ok) return name;
        const response = input.response.trim();
        if (!response) return { ok: false, error: 'EMPTY_RESPONSE' };
        if (response.length > MAX_RESPONSE_LENGTH) return { ok: false, error: 'RESPONSE_TOO_LONG' };
        if (await this.commands.find(input.guildId, name.name)) return { ok: false, error: 'ALREADY_EXISTS' };
        if ((await this.commands.count(input.guildId)) >= MAX_COMMANDS_PER_GUILD) {
            return { ok: false, error: 'LIMIT_REACHED' };
        }
        const created = await this.commands.create({
            guildId: input.guildId,
            name: name.name,
            response,
            createdBy: input.createdBy,
        });
        return { ok: true, value: created };
    }
}

export class DeleteCustomCommandUseCase implements UseCase<{ guildId: string; name: string }, CommandResult<string>> {
    private readonly commands: CustomCommandRepository;

    public constructor(commands: CustomCommandRepository) {
        this.commands = commands;
    }

    public async execute(input: { guildId: string; name: string }): Promise<CommandResult<string>> {
        const name = normalizeName(input.name);
        if (!name.ok) return name;
        if (!(await this.commands.delete(input.guildId, name.name))) return { ok: false, error: 'NOT_FOUND' };
        return { ok: true, value: name.name };
    }
}

/** Dado el texto de un mensaje, devuelve la respuesta renderizada o null si no es un comando conocido. */
export class RespondToMessageUseCase implements UseCase<
    { guildId: string; content: string; context: RenderContext },
    string | null
> {
    private readonly commands: CustomCommandRepository;

    public constructor(commands: CustomCommandRepository) {
        this.commands = commands;
    }

    public async execute(input: { guildId: string; content: string; context: RenderContext }): Promise<string | null> {
        const trigger = extractTrigger(input.content);
        if (!trigger) return null;
        const command = await this.commands.find(input.guildId, trigger);
        return command ? renderResponse(command.response, input.context) : null;
    }
}

export class CustomCommandFinder {
    private readonly commands: CustomCommandRepository;

    public constructor(commands: CustomCommandRepository) {
        this.commands = commands;
    }

    public list(guildId: string): Promise<CustomCommandData[]> {
        return this.commands.list(guildId);
    }
}
