import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'react-dom/server';
import { SessionActions } from '../components/SessionMenu';
import { avatarUrl } from '../components/useSession';
import { getDictionary } from '../lib/i18n';

const labels = getDictionary('es').header;
const base = { labels, api: 'http://api.test', dashboard: 'http://dash.test', inviteUrl: 'https://discord.com/invite-bot', onLogout: async () => undefined };
const user = { id: '992192916414005309', username: 'srfilif', avatar: null, globalName: 'SrFilif' };

describe('SessionActions', () => {
    test('sin sesión: Iniciar sesión con retorno al dashboard y Añadir bot', () => {
        const html = renderToString(<SessionActions {...base} state={{ status: 'out' }} />);
        assert.ok(html.includes('http://api.test/auth/login?returnTo=%2Fguilds'));
        assert.ok(html.includes('Iniciar sesión') && html.includes('Añadir bot'));
        assert.ok(!html.includes('Gestionar'));
    });

    test('con sesión: Gestionar antes del perfil, con avatar, y sin Iniciar sesión', () => {
        const html = renderToString(<SessionActions {...base} state={{ status: 'in', user }} />);
        assert.ok(html.includes('http://dash.test/guilds') && html.includes('Gestionar'));
        assert.ok(html.indexOf('Gestionar') < html.indexOf('avatar-btn'), 'Gestionar va antes del perfil');
        assert.ok(html.includes('cdn.discordapp.com'));
        assert.ok(html.includes('Añadir bot'));
        assert.ok(!html.includes('Iniciar sesión'));
    });

    test('cargando: el botón de login no es interactivo', () => {
        const html = renderToString(<SessionActions {...base} state={{ status: 'loading' }} />);
        assert.ok(html.includes('is-skeleton'));
        assert.ok(!html.includes('/auth/login'));
    });

    test('sin enlace de invitación no se muestra Añadir bot', () => {
        const html = renderToString(<SessionActions {...base} inviteUrl={null} state={{ status: 'out' }} />);
        assert.ok(!html.includes('Añadir bot'));
    });
});

describe('avatarUrl', () => {
    test('usa el avatar propio o el predeterminado por id', () => {
        assert.match(avatarUrl({ ...user, avatar: 'abc' }), /avatars\/992192916414005309\/abc\.png/);
        assert.match(avatarUrl(user), /embed\/avatars\/[0-5]\.png/);
    });
});
