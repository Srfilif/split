import { Module } from '@nestjs/common';
import {
    ModerationConfigFinder,
    createCustomCommandsModule,
    createReactionRolesModule,
    PrismaAutomodSettingsStore,
    PrismaEconomySettingsStore,
    PrismaLevelsSettingsStore,
    PrismaLoggerSettingsStore,
    PrismaModerationConfigRepository,
    PrismaSuggestionSettingsStore,
    PrismaTicketPanelStore,
    PrismaAutoRolesStore,
    PrismaRoleMenuStore,
    PrismaTicketSettingsStore,
    PrismaVerificationStore,
    PrismaWelcomeSettingsStore,
    UpdateModerationConfigUseCase,
} from '@split/core';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { FormsModule } from '../forms/forms.module.js';
import {
    AUTOROLES_STORE,
    AutoRolesController,
    ROLE_MENU_STORE,
    RoleMenusController,
} from './autoroles/autoroles.controller.js';
import { VERIFICATION_STORE, VerificationController } from './verification/verification.controller.js';
import { FormsAdminController } from '../forms/forms-admin.controller.js';
import { AUTOMOD_STORE, AutomodService } from './automod/automod.service.js';
import { ECONOMY_STORE, EconomyService } from './economy/economy.service.js';
import { LEVELS_STORE, LevelsService } from './levels/levels.service.js';
import { LOGGER_STORE, LoggerSettingsService } from './logger/logger.service.js';
import { MODERATION_CONFIG_REPO, ModerationService } from './moderation/moderation.service.js';
import { SUGGESTIONS_STORE, SuggestionsService } from './suggestions/suggestions.service.js';
import { TICKETS_STORE, TicketsService } from './tickets/tickets.service.js';
import { GoodbyeService, WELCOME_STORE, WelcomeService } from './welcome/welcome.service.js';
import { CUSTOM_COMMANDS, CustomCommandsController } from './custom-commands/custom-commands.controller.js';
import { REACTION_ROLES, ReactionRolesController } from './reaction-roles/reaction-roles.controller.js';
import { TICKET_PANELS, TicketPanelsController } from './ticket-panels/ticket-panels.controller.js';
import { GuildsController } from './guilds.controller.js';
import { ModulesController } from './modules.controller.js';
import { ModuleConfigController } from './module-config.controller.js';
import { ModuleRegistry } from './module-registry.js';
import { GUILD_STRUCTURE, RestGuildStructure } from './guild-structure.js';

@Module({
    imports: [AuthModule, FormsModule],
    // Orden: rutas exactas antes del comodín :module (igual que en legacy).
    controllers: [
        GuildsController,
        ModulesController,
        CustomCommandsController,
        ReactionRolesController,
        TicketPanelsController,
        FormsAdminController,
        VerificationController,
        AutoRolesController,
        RoleMenusController,
        ModuleConfigController,
    ],
    providers: [
        {
            provide: WELCOME_STORE,
            useFactory: (prisma: PrismaService) => new PrismaWelcomeSettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: AUTOMOD_STORE,
            useFactory: (prisma: PrismaService) => new PrismaAutomodSettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: LEVELS_STORE,
            useFactory: (prisma: PrismaService) => new PrismaLevelsSettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: ECONOMY_STORE,
            useFactory: (prisma: PrismaService) => new PrismaEconomySettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: TICKETS_STORE,
            useFactory: (prisma: PrismaService) => new PrismaTicketSettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: SUGGESTIONS_STORE,
            useFactory: (prisma: PrismaService) => new PrismaSuggestionSettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: LOGGER_STORE,
            useFactory: (prisma: PrismaService) => new PrismaLoggerSettingsStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: MODERATION_CONFIG_REPO,
            useFactory: (prisma: PrismaService) => new PrismaModerationConfigRepository(prisma),
            inject: [PrismaService],
        },
        {
            provide: ModerationConfigFinder,
            useFactory: (repo: PrismaModerationConfigRepository) => new ModerationConfigFinder(repo),
            inject: [MODERATION_CONFIG_REPO],
        },
        {
            provide: UpdateModerationConfigUseCase,
            useFactory: (repo: PrismaModerationConfigRepository) => new UpdateModerationConfigUseCase(repo),
            inject: [MODERATION_CONFIG_REPO],
        },
        {
            provide: REACTION_ROLES,
            useFactory: (prisma: PrismaService) => createReactionRolesModule({ prisma }),
            inject: [PrismaService],
        },
        {
            provide: TICKET_PANELS,
            useFactory: (prisma: PrismaService) => new PrismaTicketPanelStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: VERIFICATION_STORE,
            useFactory: (prisma: PrismaService) => new PrismaVerificationStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: AUTOROLES_STORE,
            useFactory: (prisma: PrismaService) => new PrismaAutoRolesStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: ROLE_MENU_STORE,
            useFactory: (prisma: PrismaService) => new PrismaRoleMenuStore(prisma),
            inject: [PrismaService],
        },
        {
            provide: CUSTOM_COMMANDS,
            useFactory: (prisma: PrismaService) => createCustomCommandsModule({ prisma }),
            inject: [PrismaService],
        },
        WelcomeService,
        GoodbyeService,
        AutomodService,
        LevelsService,
        EconomyService,
        TicketsService,
        SuggestionsService,
        LoggerSettingsService,
        ModerationService,
        ModuleRegistry,
        { provide: GUILD_STRUCTURE, useClass: RestGuildStructure },
    ],
})
export class GuildsModule {}
