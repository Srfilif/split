import { Module } from '@nestjs/common';
import { PrismaFormStore } from '@split/core';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RestFormsDiscordGateway, FORMS_DISCORD } from './discord-forms-gateway.js';
import { FORM_STORE } from './forms-admin.controller.js';
import { FormsPublicController } from './forms-public.controller.js';

@Module({
    imports: [AuthModule],
    // El controlador admin vive en GuildsModule: sus rutas deben registrarse antes del comodín :module.
    controllers: [FormsPublicController],
    providers: [
        {
            provide: FORM_STORE,
            useFactory: (prisma: PrismaService) => new PrismaFormStore(prisma),
            inject: [PrismaService],
        },
        { provide: FORMS_DISCORD, useClass: RestFormsDiscordGateway },
    ],
    exports: [FORM_STORE],
})
export class FormsModule {}
