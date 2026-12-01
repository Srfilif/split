/**
 * Raíz de composición del contexto de reaction roles.
 */
import type { PrismaClient } from '@prisma/client';
import {
    AddPanelRoleUseCase,
    CreatePanelUseCase,
    DeletePanelUseCase,
    ReactionRoleFinder,
    RemovePanelRoleUseCase,
    ResolveRoleToggleUseCase,
    SetReactionPanelMessageUseCase,
} from './application/reaction-role-use-cases.js';
import { PrismaReactionRolePanelRepository } from './infrastructure/persistence/prisma-reaction-role-repository.js';

export function createReactionRolesModule(deps: { prisma: PrismaClient }) {
    const panels = new PrismaReactionRolePanelRepository(deps.prisma);
    return {
        createPanel: new CreatePanelUseCase(panels),
        addRole: new AddPanelRoleUseCase(panels),
        removeRole: new RemovePanelRoleUseCase(panels),
        deletePanel: new DeletePanelUseCase(panels),
        setMessage: new SetReactionPanelMessageUseCase(panels),
        resolveToggle: new ResolveRoleToggleUseCase(panels),
        finder: new ReactionRoleFinder(panels),
        panels,
    };
}

export type ReactionRolesModule = ReturnType<typeof createReactionRolesModule>;
