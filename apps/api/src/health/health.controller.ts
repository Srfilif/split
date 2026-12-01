import { Controller, Get, Inject, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller()
export class HealthController {
    private readonly prisma: PrismaService;

    public constructor(@Inject(PrismaService) prisma: PrismaService) {
        this.prisma = prisma;
    }

    @Get('health')
    public health(): { ok: boolean } {
        return { ok: true };
    }

    @Get('ready')
    public async ready(@Res({ passthrough: true }) res: Response): Promise<{ ready: boolean }> {
        try {
            await this.prisma.$queryRaw`SELECT 1`;
            return { ready: true };
        } catch {
            res.status(503);
            return { ready: false };
        }
    }
}
