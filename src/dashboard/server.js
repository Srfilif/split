/**
 * dashboard/server.js
 * Servidor web: landing pública + dashboard con login de Discord + API de configuración.
 *
 * Uso integrado (arranca con el bot cuando ENABLE_DASHBOARD=true):
 *   const { startDashboard } = require('./dashboard/server');
 *   await startDashboard(client);
 *
 * Uso standalone (sin bot, solo web + BD):
 *   node src/dashboard/server.js
 */

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const Logger = require('../utils/logger');
const { dashboardConfig } = require('./config');
const auth = require('./auth');
const { isBotInGuild, getGuildStructure } = require('./discord');
const { getModule, publicSchema, ValidationError } = require('./modules');

const PUBLIC_DIR = path.join(__dirname, 'public');
const GUILDS_CACHE_MS = 60 * 1000;

// Rate limit simple en memoria: 180 req/min por IP en /api
const hits = new Map();
setInterval(() => {
    const cutoff = Date.now() - 60_000;
    for (const [ip, arr] of hits) {
        const fresh = arr.filter(t => t > cutoff);
        if (fresh.length === 0) hits.delete(ip);
        else hits.set(ip, fresh);
    }
}, 60_000).unref();

function rateLimit(req, res, next) {
    const ip = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
    const now = Date.now();
    const arr = (hits.get(ip) ?? []).filter(t => now - t < 60_000);
    arr.push(now);
    hits.set(ip, arr);
    if (arr.length > 180) return res.status(429).json({ error: 'Demasiadas peticiones, espera un momento' });
    next();
}

function getSessionId(req, secret) {
    const cookies = auth.parseCookies(req.headers.cookie);
    const sid = auth.verifySessionCookie(cookies[auth.COOKIE_NAME], secret);
    if (!sid) return null;
    return auth.getSession(sid) ? sid : null;
}

function setSessionCookie(res, sid, secret, secure) {
    const value = auth.signSessionId(sid, secret);
    const parts = [
        `${auth.COOKIE_NAME}=${encodeURIComponent(value)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${Math.floor(auth.SESSION_TTL_MS / 1000)}`,
    ];
    if (secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${auth.COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function createApp({ getClient, config }) {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '256kb' }));

    // Cabeceras de seguridad básicas
    app.use((req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        next();
    });

    const secure = config.baseUrl.startsWith('https://');
    const callbackUrl = `${config.baseUrl}/auth/callback`;
    const authEnabled = Boolean(config.clientId && config.clientSecret);

    // ─────────────────────────────────────────
    // API pública
    // ─────────────────────────────────────────

    app.get('/api/public/meta', (req, res) => {
        res.json({
            clientId: config.clientId,
            authEnabled,
            inviteUrl: config.clientId
                ? `https://discord.com/oauth2/authorize?client_id=${config.clientId}&permissions=8&scope=bot%20applications.commands`
                : null,
        });
    });

    app.get('/api/public/stats', (req, res) => {
        const client = getClient();
        if (!client?.user) {
            return res.json({ online: false, guilds: 0, users: 0, commands: 0, uptimeMs: 0, ping: null });
        }
        const stats = typeof client.getStats === 'function' ? client.getStats() : {};
        res.json({
            online: true,
            guilds: client.guilds?.cache?.size ?? 0,
            users: client.users?.cache?.size ?? 0,
            commands: client.commands?.size ?? 0,
            uptimeMs: stats.uptime?.total ?? 0,
            ping: stats.ping ?? null,
            commandsExecuted: stats.commandsExecuted ?? 0,
        });
    });

    app.get('/api/public/commands', (req, res) => {
        const client = getClient();
        if (!client?.commands) return res.json({ categories: {} });
        const categories = {};
        for (const cmd of client.commands.values()) {
            const cat = cmd.category ?? 'general';
            if (!categories[cat]) categories[cat] = [];
            categories[cat].push({ name: cmd.data?.name, description: cmd.data?.description ?? '' });
        }
        res.json({ categories });
    });

    // ─────────────────────────────────────────
    // Auth
    // ─────────────────────────────────────────

    app.get('/auth/login', (req, res) => {
        if (!authEnabled) {
            return res.status(503).send('Login no configurado: faltan CLIENT_ID / CLIENT_SECRET en el .env');
        }
        const state = auth.createState('/dashboard');
        res.redirect(auth.buildAuthorizeUrl({ clientId: config.clientId, redirectUri: callbackUrl, state }));
    });

    app.get('/auth/callback', async (req, res) => {
        try {
            if (!authEnabled) return res.status(503).send('Login no configurado');
            const { code, state } = req.query;
            const saved = auth.consumeState(state);
            if (!code || !saved) return res.status(400).send('Sesión de login inválida o expirada');
            const tokens = await auth.exchangeCode({
                clientId: config.clientId,
                clientSecret: config.clientSecret,
                redirectUri: callbackUrl,
                code,
            });
            const user = await auth.discordApi('/users/@me', tokens.access_token);
            const sid = auth.createSession({
                accessToken: tokens.access_token,
                refreshToken: tokens.refresh_token,
                expiresIn: tokens.expires_in,
                user: { id: user.id, username: user.username, avatar: user.avatar, globalName: user.global_name },
            });
            setSessionCookie(res, sid, config.sessionSecret, secure);
            res.redirect(saved.redirect ?? '/dashboard');
        } catch (err) {
            Logger.error(`[dashboard] Error en OAuth callback: ${err.message}`);
            res.status(500).send('Error iniciando sesión con Discord');
        }
    });

    app.post('/auth/logout', (req, res) => {
        const sid = getSessionId(req, config.sessionSecret);
        if (sid) auth.destroySession(sid);
        clearSessionCookie(res);
        res.json({ ok: true });
    });

    // ─────────────────────────────────────────
    // Middlewares autenticados
    // ─────────────────────────────────────────

    async function requireAuth(req, res, next) {
        const sid = getSessionId(req, config.sessionSecret);
        if (!sid) return res.status(401).json({ error: 'No has iniciado sesión' });
        const session = auth.getSession(sid);
        try {
            await auth.ensureFreshToken(session, { clientId: config.clientId, clientSecret: config.clientSecret });
        } catch {
            auth.destroySession(sid);
            clearSessionCookie(res);
            return res.status(401).json({ error: 'Sesión expirada, inicia sesión de nuevo' });
        }
        req.session = session;
        next();
    }

    async function userGuilds(session) {
        const now = Date.now();
        if (session.guildsCache && now - session.guildsFetchedAt < GUILDS_CACHE_MS) return session.guildsCache;
        const guilds = await auth.discordApi('/users/@me/guilds', session.accessToken);
        session.guildsCache = guilds;
        session.guildsFetchedAt = now;
        return guilds;
    }

    async function requireGuildAccess(req, res, next) {
        try {
            const guilds = await userGuilds(req.session);
            const guild = guilds.find(g => g.id === req.params.guildId);
            if (!guild) return res.status(404).json({ error: 'Servidor no encontrado' });
            if (!auth.canManageGuild(guild)) {
                return res.status(403).json({ error: 'Necesitas el permiso Gestionar servidor' });
            }
            const client = getClient();
            const botIn = await isBotInGuild(guild.id, { client, botToken: config.botToken });
            if (!botIn) return res.status(409).json({ error: 'El bot no está en este servidor', botIn: false });
            req.guildRef = guild;
            next();
        } catch (err) {
            if (err.code === 'DISCORD_UNAUTHORIZED') {
                return res.status(401).json({ error: 'Sesión expirada, inicia sesión de nuevo' });
            }
            next(err);
        }
    }

    // ─────────────────────────────────────────
    // API privada
    // ─────────────────────────────────────────

    app.get('/auth/me', requireAuth, (req, res) => {
        res.json({ user: req.session.user });
    });

    app.get('/api/modules', requireAuth, (req, res) => {
        res.json({ modules: publicSchema() });
    });

    app.get('/api/guilds', rateLimit, requireAuth, async (req, res, next) => {
        try {
            const client = getClient();
            const guilds = await userGuilds(req.session);
            const manageable = guilds.filter(g => auth.canManageGuild(g));
            const out = [];
            for (const g of manageable) {
                const botIn = client?.guilds?.cache?.has(g.id)
                    ?? await isBotInGuild(g.id, { client, botToken: config.botToken });
                out.push({
                    id: g.id,
                    name: g.name,
                    icon: g.icon,
                    owner: Boolean(g.owner),
                    botIn,
                });
            }
            // Primero los que tienen el bot
            out.sort((a, b) => Number(b.botIn) - Number(a.botIn));
            res.json({ guilds: out });
        } catch (err) {
            if (err.code === 'DISCORD_UNAUTHORIZED') {
                return res.status(401).json({ error: 'Sesión expirada, inicia sesión de nuevo' });
            }
            next(err);
        }
    });

    app.get('/api/guilds/:guildId/overview', rateLimit, requireAuth, requireGuildAccess, async (req, res, next) => {
        try {
            const client = getClient();
            const guildId = req.params.guildId;
            const [structure, configs] = await Promise.all([
                getGuildStructure(guildId, { client, botToken: config.botToken }).catch(() => ({ channels: [], categories: [], roles: [] })),
                readAllConfigs(guildId),
            ]);
            const cached = client?.guilds?.cache?.get(guildId);
            res.json({
                guild: {
                    id: req.guildRef.id,
                    name: req.guildRef.name,
                    icon: req.guildRef.icon,
                    memberCount: cached?.memberCount ?? null,
                },
                structure,
                configs,
            });
        } catch (err) {
            next(err);
        }
    });

    app.get('/api/guilds/:guildId/:module', rateLimit, requireAuth, requireGuildAccess, async (req, res, next) => {
        try {
            const module = getModule(req.params.module);
            if (!module) return res.status(404).json({ error: 'Módulo desconocido' });
            res.json({ module: module.id, config: await module.read(req.params.guildId) });
        } catch (err) {
            next(err);
        }
    });

    app.put('/api/guilds/:guildId/:module', rateLimit, requireAuth, requireGuildAccess, async (req, res, next) => {
        try {
            const module = getModule(req.params.module);
            if (!module) return res.status(404).json({ error: 'Módulo desconocido' });
            if (!req.body || typeof req.body !== 'object') {
                return res.status(400).json({ error: 'Cuerpo JSON inválido' });
            }
            const config = await module.write(req.params.guildId, req.body);
            Logger.info(`[dashboard] ${req.session.user.username} guardó ${module.id} en ${req.params.guildId}`);
            res.json({ module: module.id, config });
        } catch (err) {
            next(err);
        }
    });

    async function readAllConfigs(guildId) {
        const entries = await Promise.all(
            publicSchema().map(async m => {
                try {
                    return [m.id, await getModule(m.id).read(guildId)];
                } catch (err) {
                    Logger.warn(`[dashboard] No se pudo leer ${m.id} en ${guildId}: ${err.message}`);
                    return [m.id, null];
                }
            }),
        );
        return Object.fromEntries(entries);
    }

    // ─────────────────────────────────────────
    // Páginas
    // ─────────────────────────────────────────

    app.get('/dashboard', (req, res) => {
        res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html'));
    });

    app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

    // 404 API
    app.use('/api', (req, res) => res.status(404).json({ error: 'No encontrado' }));

    // Manejador de errores
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err instanceof ValidationError || err?.status === 400) {
            return res.status(400).json({ error: err.message });
        }
        if (err?.type === 'entity.parse.failed') {
            return res.status(400).json({ error: 'JSON inválido' });
        }
        Logger.error(`[dashboard] ${req.method} ${req.path}: ${err.message}`);
        res.status(500).json({ error: 'Error interno del servidor' });
    });

    return app;
}

let runningServer = null;

async function startDashboard(client = null) {
    const config = dashboardConfig();
    if (!config.sessionSecret) {
        config.sessionSecret = crypto.randomBytes(32).toString('hex');
        Logger.warn('[dashboard] DASHBOARD_SECRET no configurado: se usa uno efímero (las sesiones no sobreviven reinicios)');
    }
    const app = createApp({ getClient: () => client, config });
    await new Promise((resolve, reject) => {
        runningServer = app.listen(config.port, () => resolve());
        runningServer.on('error', reject);
    });
    Logger.success(`[dashboard] Landing + dashboard en ${config.baseUrl}`);
    return runningServer;
}

async function stopDashboard() {
    if (runningServer) {
        await new Promise(resolve => { runningServer.close(resolve); });
        runningServer = null;
    }
}

// Standalone: node src/dashboard/server.js (web + BD, sin bot)
if (require.main === module) {
    require('dotenv').config();
    const database = require('../database');
    (async () => {
        try {
            await database.connect();
            await startDashboard(null);
        } catch (err) {
            Logger.error(`[dashboard] No se pudo arrancar: ${err.message}`);
            process.exit(1);
        }
    })();
}

module.exports = { createApp, startDashboard, stopDashboard };
