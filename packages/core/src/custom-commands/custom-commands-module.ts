/**
 * Raíz de composición del contexto de comandos personalizados.
 */
import type { PrismaClient } from '@prisma/client';
import {
    CreateCustomCommandUseCase,
    CustomCommandFinder,
    DeleteCustomCommandUseCase,
    RespondToMessageUseCase,
} from './application/custom-command-use-cases.js';
import { PrismaCustomCommandRepository } from './infrastructure/persistence/prisma-custom-command-repository.js';

export function createCustomCommandsModule(deps: { prisma: PrismaClient }) {
    const commands = new PrismaCustomCommandRepository(deps.prisma);
    return {
        create: new CreateCustomCommandUseCase(commands),
        remove: new DeleteCustomCommandUseCase(commands),
        respond: new RespondToMessageUseCase(commands),
        finder: new CustomCommandFinder(commands),
        commands,
    };
}

export type CustomCommandsModule = ReturnType<typeof createCustomCommandsModule>;
