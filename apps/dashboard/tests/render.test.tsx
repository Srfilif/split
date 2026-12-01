import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { MODULE_DESCRIPTORS } from '@split/contracts';
import { App } from '../src/app';

const SESSION = { user: { id: 'u1', username: 'tester', avatar: null, globalName: 'Tester' } };
const GUILDS = [{ id: 'g1', name: 'Guild Uno', icon: null, owner: true, botIn: true }];
const STRUCTURE = {
    channels: [{ id: 'c1', name: 'general', type: 0, parentId: null, position: 0 }],
    categories: [{ id: 'cat1', name: 'Cat' }],
    roles: [{ id: 'r1', name: 'Mod', color: 0, position: 1, managed: false, everyone: false }],
};

const MODULE_CONFIGS: Record<string, Record<string, unknown>> = {
    welcome: {
        enabled: true, channelId: 'c1', message: 'hola', embedEnabled: true, embedColor: '#5865F2',
        embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null,
        dmEnabled: false, dmMessage: null, autoRoleId: null,
    },
    goodbye: {
        enabled: false, channelId: null, message: null, embedEnabled: false, embedColor: '#ED4245',
        embedTitle: null, embedImageUrl: null, embedThumbnailUrl: null, embedFooter: null,
    },
    automod: {
        enabled: true, antiInvite: true, antiLinks: false, antiWords: true, antiSpam: false,
        antiMention: false, antiMassEmoji: false, bannedWords: ['spam'], whitelistInvites: [],
        whitelistLinks: [], spamMessages: 5, spamWindowSec: 10, maxMentions: 5, maxEmojis: 10,
        action: 'DELETE', timeoutSeconds: 600, logChannelId: null, exemptRoles: [], exemptChannels: [],
    },
    levels: {
        enabled: true, xpPerMessage: 15, cooldownSeconds: 60, announceChannelId: null,
        noXpRoles: [], noXpChannels: [], rewards: [{ level: 5, roleId: 'r1' }],
    },
    economy: {
        enabled: true, currencyEmoji: '🪙', currencyName: 'monedas', startBalance: 100,
        dailyBase: 250, dailyStreakBonus: 50, dailyMaxBonus: 500, workMin: 50, workMax: 150, workCooldown: 3600,
        items: [{ id: 1, name: 'VIP', description: null, price: 500, roleId: null, stock: null, available: true, purchases: 0 }],
    },
    tickets: {
        enabled: true, panelChannelId: null, categoryId: null, transcriptChannelId: null,
        supportRoleId: null, panelTitle: 'T', panelDescription: 'D', buttonText: 'B', openTickets: 2,
    },
    suggestions: {
        enabled: true, channelId: null, logChannelId: null, staffRoleId: null, autoApprove: false,
        counts: { PENDING: 1, APPROVED: 2, REJECTED: 0 },
    },
    logger: {
        enabled: true, ignoreBots: true, ignoredChannels: [], ignoredRoles: [],
        configs: [{ event: 'MESSAGE_DELETE', channelId: 'c1', enabled: true }],
    },
    moderation: { warnLimit: 3, autoAction: 'TIMEOUT', autoDuration: 600 },
};

function renderAt(path: string, seed?: (client: QueryClient) => void): string {
    const client = new QueryClient();
    client.setQueryData(['session'], SESSION);
    client.setQueryData(['modules'], MODULE_DESCRIPTORS);
    seed?.(client);
    return renderToString(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={[path]}>
                <App />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

describe('render SSR', () => {
    test('/login sin sesión muestra el spinner de comprobación', () => {
        const client = new QueryClient();
        const html = renderToString(
            <QueryClientProvider client={client}>
                <MemoryRouter initialEntries={['/login']}>
                    <App />
                </MemoryRouter>
            </QueryClientProvider>,
        );
        assert.ok(html.includes('Comprobando sesión'));
    });

    test('/guilds lista servidores', () => {
        const html = renderAt('/guilds', (client) => {
            client.setQueryData(['guilds'], GUILDS);
            client.setQueryData(['public-meta'], { clientId: 'c', authEnabled: true, inviteUrl: null });
        });
        assert.ok(html.includes('Elige un servidor'));
        assert.ok(html.includes('Guild Uno'));
        assert.ok(html.includes('Configurar'));
    });

    test('/guilds/:id muestra resumen y navegación de módulos', () => {
        const html = renderAt('/guilds/g1', (client) => {
            client.setQueryData(['overview', 'g1'], {
                guild: { id: 'g1', name: 'Guild Uno', icon: null, memberCount: 42 },
                structure: STRUCTURE,
                configs: { welcome: MODULE_CONFIGS.welcome },
            });
        });
        assert.ok(html.includes('Guild Uno'));
        assert.ok(html.includes('42 miembros'));
        assert.ok(html.includes('Resumen'));
        assert.ok(html.includes('Bienvenidas'));
        assert.ok(html.includes('Economía'));
    });

    test('cada módulo renderiza su formulario', () => {
        const expectations: Record<string, string[]> = {
            welcome: ['Bienvenidas', 'DM de bienvenida', 'Autorol', 'Guardar cambios'],
            goodbye: ['Despedidas', 'Mensaje'],
            automod: ['AutoMod', 'Anti-spam', 'Palabras prohibidas'],
            levels: ['Niveles', 'Anuncios', 'Recompensas', 'Tarjeta de rango'],
            economy: ['Economía', 'Tienda', 'VIP'],
            tickets: ['Tickets', 'Texto del botón'],
            suggestions: ['Sugerencias', 'Aprobación automática'],
            logger: ['Logger', 'Eventos', 'Mensaje Eliminado'],
            moderation: ['Moderación', 'Auto-sanción'],
        };
        for (const [moduleId, markers] of Object.entries(expectations)) {
            const html = renderAt(`/guilds/g1/modules/${moduleId}`, (client) => {
                client.setQueryData(['overview', 'g1'], {
                    guild: { id: 'g1', name: 'Guild Uno', icon: null, memberCount: null },
                    structure: STRUCTURE,
                    configs: {},
                });
                client.setQueryData(['module', 'g1', moduleId], MODULE_CONFIGS[moduleId]);
            });
            for (const marker of markers) {
                assert.ok(html.includes(marker), `${moduleId} debería contener «${marker}»`);
            }
        }
    });

    test('ruta desconocida muestra 404', () => {
        const html = renderAt('/no-existe');
        assert.ok(html.includes('404'));
    });

    test('comandos personalizados lista los comandos y muestra el límite', () => {
        const html = renderAt('/guilds/g1/custom-commands', (client) => {
            client.setQueryData(['overview', 'g1'], {
                guild: { id: 'g1', name: 'Guild Uno', icon: null, memberCount: null },
                structure: STRUCTURE,
                configs: {},
            });
            client.setQueryData(['custom-commands', 'g1'], {
                commands: [{ id: 1, name: 'reglas', response: 'Sé amable con {user}', createdBy: 'u1' }],
                limit: 50,
            });
        });
        assert.ok(html.includes('Comandos personalizados'));
        assert.ok(html.includes('!reglas'));
        assert.ok(html.includes('1/50'));
        assert.ok(html.includes('Crear comando'));
    });

    test('reaction roles muestra los paneles con el nombre del rol', () => {
        const html = renderAt('/guilds/g1/reaction-roles', (client) => {
            client.setQueryData(['overview', 'g1'], {
                guild: { id: 'g1', name: 'Guild Uno', icon: null, memberCount: null },
                structure: STRUCTURE,
                configs: {},
            });
            client.setQueryData(['reaction-roles', 'g1'], {
                panels: [
                    {
                        id: 4,
                        channelId: 'c1',
                        messageId: 'm',
                        title: 'Elige tus roles',
                        description: null,
                        items: [{ roleId: 'r1', label: 'Moderación', emoji: null }],
                    },
                ],
            });
        });
        assert.ok(html.includes('Elige tus roles'));
        assert.ok(html.includes('Mod'));
    });
});
