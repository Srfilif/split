/**
 * dashboard/config.js
 * Configuración del servidor web (landing + dashboard) desde variables de entorno.
 */

function dashboardConfig() {
    const port = parseInt(process.env.DASHBOARD_PORT ?? '3000', 10) || 3000;
    const baseUrl = (process.env.DASHBOARD_URL ?? `http://localhost:${port}`).replace(/\/$/, '');

    return {
        enabled: process.env.ENABLE_DASHBOARD === 'true',
        port,
        baseUrl,
        clientId: process.env.CLIENT_ID ?? '',
        clientSecret: process.env.CLIENT_SECRET ?? '',
        // Secreto para firmar cookies de sesión. Si falta se genera uno efímero
        // (las sesiones no sobreviven reinicios) y se avisa en el arranque.
        sessionSecret: process.env.DASHBOARD_SECRET ?? '',
        botToken: process.env.DISCORD_TOKEN ?? '',
    };
}

module.exports = { dashboardConfig };
