/**
 * dashboard/auth.js
 * OAuth2 de Discord + sesiones firmadas en cookie (sin dependencias extra).
 *
 * Flujo: /auth/login → Discord → /auth/callback → cookie sb_session → /dashboard
 */

const crypto = require('crypto');

const COOKIE_NAME = 'sb_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutos

const DISCORD_API = 'https://discord.com/api/v10';
const DISCORD_AUTHORIZE = 'https://discord.com/oauth2/authorize';
const DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token';

// ─────────────────────────────────────────
// Tiendas en memoria
// ─────────────────────────────────────────

const sessions = new Map(); // sid → { accessToken, refreshToken, expiresAt, user, guildsCache, guildsFetchedAt }
const states = new Map(); // state → { createdAt, redirect }

setInterval(() => {
    const now = Date.now();
    for (const [sid, s] of sessions) {
        if (now - s.createdAt > SESSION_TTL_MS) sessions.delete(sid);
    }
    for (const [state, s] of states) {
        if (now - s.createdAt > STATE_TTL_MS) states.delete(state);
    }
}, 5 * 60 * 1000).unref();

// ─────────────────────────────────────────
// Firma de cookies (HMAC-SHA256)
// ─────────────────────────────────────────

function b64urlEncode(buf) {
    return Buffer.from(buf).toString('base64url');
}

function signSessionId(sid, secret) {
    const sig = crypto.createHmac('sha256', secret).update(sid).digest();
    return `${b64urlEncode(sid)}.${b64urlEncode(sig)}`;
}

function verifySessionCookie(value, secret) {
    if (!value || typeof value !== 'string') return null;
    const parts = value.split('.');
    if (parts.length !== 2) return null;
    let sid;
    try {
        sid = Buffer.from(parts[0], 'base64url').toString('utf8');
    } catch {
        return null;
    }
    const expected = crypto.createHmac('sha256', secret).update(sid).digest();
    const actual = Buffer.from(parts[1], 'base64url');
    if (actual.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(actual, expected)) return null;
    return sid;
}

function parseCookies(header) {
    const out = {};
    if (!header) return out;
    for (const part of header.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key) out[key] = decodeURIComponent(val);
    }
    return out;
}

// ─────────────────────────────────────────
// OAuth2
// ─────────────────────────────────────────

/**
 * Construye la URL de autorización de Discord.
 */
function buildAuthorizeUrl({ clientId, redirectUri, state }) {
    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'identify guilds',
        state,
        prompt: 'none',
    });
    return `${DISCORD_AUTHORIZE}?${params.toString()}`;
}

function createState(redirect = '/dashboard') {
    const state = crypto.randomBytes(16).toString('hex');
    states.set(state, { createdAt: Date.now(), redirect });
    return state;
}

function consumeState(state) {
    const entry = states.get(state);
    if (entry) states.delete(state);
    if (!entry || Date.now() - entry.createdAt > STATE_TTL_MS) return null;
    return entry;
}

async function exchangeCode({ clientId, clientSecret, redirectUri, code }) {
    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
    });
    const res = await fetch(DISCORD_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
    });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Discord token exchange falló (${res.status}): ${text.slice(0, 200)}`);
    }
    return res.json();
}

async function refreshAccessToken({ clientId, clientSecret, refreshToken }) {
    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
    });
    const res = await fetch(DISCORD_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
    });
    if (!res.ok) throw new Error(`Discord token refresh falló (${res.status})`);
    return res.json();
}

async function discordApi(path, accessToken) {
    const res = await fetch(`${DISCORD_API}${path}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401) {
        const err = new Error('Token de Discord expirado');
        err.code = 'DISCORD_UNAUTHORIZED';
        throw err;
    }
    if (!res.ok) throw new Error(`Discord API ${path} falló (${res.status})`);
    return res.json();
}

// ─────────────────────────────────────────
// Sesiones
// ─────────────────────────────────────────

function createSession({ accessToken, refreshToken, expiresIn, user }) {
    const sid = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, {
        accessToken,
        refreshToken,
        expiresAt: Date.now() + (expiresIn ?? 604800) * 1000,
        user,
        createdAt: Date.now(),
        guildsCache: null,
        guildsFetchedAt: 0,
    });
    return sid;
}

function getSession(sid) {
    const s = sessions.get(sid);
    if (!s) return null;
    if (Date.now() - s.createdAt > SESSION_TTL_MS) {
        sessions.delete(sid);
        return null;
    }
    return s;
}

function destroySession(sid) {
    sessions.delete(sid);
}

/**
 * Refresca el access token si está por expirar (margen de 60s).
 */
async function ensureFreshToken(session, { clientId, clientSecret }) {
    if (Date.now() < session.expiresAt - 60_000) return;
    if (!session.refreshToken) return;
    const tokens = await refreshAccessToken({ clientId, clientSecret, refreshToken: session.refreshToken });
    session.accessToken = tokens.access_token;
    session.refreshToken = tokens.refresh_token ?? session.refreshToken;
    session.expiresAt = Date.now() + (tokens.expires_in ?? 604800) * 1000;
}

// ─────────────────────────────────────────
// Permisos
// ─────────────────────────────────────────

const MANAGE_GUILD_BIT = 0x20n;

/**
 * ¿Puede gestionar este guild? (dueño o permiso Manage Guild)
 * @param {{owner?:boolean, permissions?:string}} guild - entrada de /users/@me/guilds
 */
function canManageGuild(guild) {
    if (!guild) return false;
    if (guild.owner) return true;
    try {
        return (BigInt(guild.permissions ?? '0') & MANAGE_GUILD_BIT) === MANAGE_GUILD_BIT;
    } catch {
        return false;
    }
}

module.exports = {
    COOKIE_NAME,
    SESSION_TTL_MS,
    DISCORD_API,
    sessions,
    signSessionId,
    verifySessionCookie,
    parseCookies,
    buildAuthorizeUrl,
    createState,
    consumeState,
    exchangeCode,
    refreshAccessToken,
    discordApi,
    createSession,
    getSession,
    destroySession,
    ensureFreshToken,
    canManageGuild,
};
