import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'react-dom/server';
import { FALLBACK_COMMANDS, FALLBACK_STATS } from '../lib/api';
import { CommandsSection } from '../components/CommandsSection';
import { Features } from '../components/Features';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { LiveStats } from '../components/LiveStats';

describe('render landing', () => {
    test('Hero con y sin invite', () => {
        const online = renderToString(
            <Hero inviteUrl="https://discord.gg/x" dashboardUrl="http://localhost:5173" stats={FALLBACK_STATS} apiBaseUrl="" />,
        );
        assert.ok(online.includes('Multiplica tu comunidad'));
        assert.ok(online.includes('https://discord.gg/x'));
        const offline = renderToString(
            <Hero inviteUrl={null} dashboardUrl="http://localhost:5173" stats={FALLBACK_STATS} apiBaseUrl="" />,
        );
        assert.ok(!offline.includes('https://discord.gg/x'));
        assert.ok(offline.includes('Añadir a Discord'));
    });

    test('LiveStats muestra valores iniciales y estado', () => {
        const online = renderToString(
            <LiveStats
                initial={{ online: true, guilds: 1200, users: 34000, commands: 102, uptimeMs: 1, ping: 42 }}
                apiBaseUrl=""
            />,
        );
        assert.ok(online.includes('En línea'));
        assert.ok(online.includes('1.200') || online.includes('1200'));
        // Con datos reales pero el bot caído se muestra el estado.
        const down = renderToString(<LiveStats initial={{ ...FALLBACK_STATS, guilds: 5, users: 90 }} apiBaseUrl="" />);
        assert.ok(down.includes('Offline'));
        // Sin datos (API caída) no se muestran ceros engañosos.
        const empty = renderToString(<LiveStats initial={FALLBACK_STATS} apiBaseUrl="" />);
        assert.ok(!empty.includes('Offline') && !empty.includes('servidores'));
    });

    test('CommandsSection agrupa y filtra vacíos', () => {
        const full = renderToString(
            <CommandsSection
                commands={{ categories: { general: [{ name: 'ping', description: 'Pong' }] } }}
            />,
        );
        assert.ok(full.includes('/ping'));
        assert.ok(full.includes('Pong'));
        assert.ok(full.includes('General'));
        const empty = renderToString(<CommandsSection commands={FALLBACK_COMMANDS} />);
        assert.ok(empty.includes('cuando la API esté disponible'));
    });

    test('secciones estáticas', () => {
        assert.ok(renderToString(<Features />).includes('Protección automática'));
        assert.ok(renderToString(<HowItWorks inviteUrl={null} dashboardUrl="http://localhost:5173" />).includes('Listo en tres pasos'));
        assert.ok(renderToString(<SiteFooter inviteUrl={null} dashboardUrl="http://localhost:5173" />).includes('no afiliado'));
        const header = renderToString(<SiteHeader inviteUrl="https://discord.gg/x" dashboardUrl="http://localhost:5173" />);
        assert.ok(header.includes('Características'));
        assert.ok(!renderToString(<SiteFooter inviteUrl={null} dashboardUrl="x" />).toLowerCase().includes('korx'));
    });
});
