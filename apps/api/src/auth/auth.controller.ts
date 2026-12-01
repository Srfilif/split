import { Controller, Get, HttpCode, Inject, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { authMeSchema } from '@split/contracts';
import type { ApiConfig } from '@split/config';
import { API_CONFIG } from '../api-config.js';
import { AuthService } from './auth.service.js';
import { COOKIE_NAME, clearSessionCookie, setSessionCookie, verifySessionCookie } from './session-cookie.js';
import { SessionGuard } from './session.guard.js';
import type { AuthedRequest } from './session.guard.js';

@Controller()
export class AuthController {
    private readonly config: ApiConfig;
    private readonly auth: AuthService;

    public constructor(@Inject(API_CONFIG) config: ApiConfig, @Inject(AuthService) auth: AuthService) {
        this.config = config;
        this.auth = auth;
    }

    @Get('auth/login')
    public async login(@Query('returnTo') returnTo: string | undefined, @Res() res: Response): Promise<void> {
        res.redirect(await this.auth.loginUrl(returnTo));
    }

    @Get('auth/callback')
    public async callback(
        @Query('code') code: string | undefined,
        @Query('state') state: string | undefined,
        @Res() res: Response,
    ): Promise<void> {
        const { sid, redirect } = await this.auth.handleCallback(code, state);
        setSessionCookie(res, sid, this.config.SESSION_SECRET, this.config.baseUrl.startsWith('https://'));
        res.redirect(`${this.config.frontendUrl}${redirect}`);
    }

    @Post('auth/logout')
    @HttpCode(200)
    public async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: boolean }> {
        const sid = verifySessionCookie(req.cookies?.[COOKIE_NAME] as string | undefined, this.config.SESSION_SECRET);
        await this.auth.logout(sid);
        clearSessionCookie(res);
        return { ok: true };
    }

    @Get('auth/me')
    @UseGuards(SessionGuard)
    public me(@Req() req: AuthedRequest): unknown {
        return authMeSchema.parse({ user: req.authSession?.user });
    }
}
