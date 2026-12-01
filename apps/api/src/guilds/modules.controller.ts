import { Controller, Get, UseGuards } from '@nestjs/common';
import { MODULE_DESCRIPTORS, modulesResponseSchema } from '@split/contracts';
import { SessionGuard } from '../auth/session.guard.js';

@Controller('api/modules')
export class ModulesController {
    @Get()
    @UseGuards(SessionGuard)
    public list(): unknown {
        return modulesResponseSchema.parse({ modules: MODULE_DESCRIPTORS });
    }
}
