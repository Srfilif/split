/**
 * Características del bot. Los textos viven en messages/*.json (features.items.<slug>);
 * aquí solo lo que no depende del idioma. El test comprueba que cada comando relacionado existe.
 */
export interface FeatureDef {
    slug: string;
    /** Nombre del icono en /brand/icons. */
    icon: string;
    /** Comandos relacionados (nombres de /comando). */
    commands: readonly string[];
    /** Ruta del dashboard que lo configura (dentro de /guilds/:id/). */
    dashboardPath: string;
}

export const FEATURES = [
    { slug: 'moderation', icon: 'moderation', commands: ['ban', 'kick', 'timeout', 'warn', 'warnings', 'case', 'cases', 'history', 'purge', 'tempban', 'lock', 'slowmode'], dashboardPath: 'modules/moderation' },
    { slug: 'automod', icon: 'automod', commands: ['automod'], dashboardPath: 'modules/automod' },
    { slug: 'antiraid', icon: 'antiraid', commands: ['antiraid'], dashboardPath: 'verification' },
    { slug: 'levels', icon: 'levels', commands: ['rank', 'leaderboard', 'levelconfig', 'givexp', 'levelimport'], dashboardPath: 'modules/levels' },
    { slug: 'economy', icon: 'economy', commands: ['daily', 'work', 'bal', 'bank', 'pay', 'shop', 'baltop', 'economyadmin'], dashboardPath: 'modules/economy' },
    { slug: 'tickets', icon: 'tickets', commands: ['ticket'], dashboardPath: 'tickets' },
    { slug: 'forms', icon: 'polls', commands: [], dashboardPath: 'forms' },
    { slug: 'verification', icon: 'antiraid', commands: [], dashboardPath: 'verification' },
    { slug: 'welcome', icon: 'welcome', commands: ['welcome', 'goodbye', 'invites'], dashboardPath: 'modules/welcome' },
    { slug: 'roles', icon: 'reactionroles', commands: ['reactionrole', 'temprole'], dashboardPath: 'auto-roles' },
    { slug: 'giveaways', icon: 'giveaways', commands: ['giveaway', 'poll', 'suggest', 'starboard'], dashboardPath: 'modules/suggestions' },
    { slug: 'logger', icon: 'logger', commands: ['logger', 'audit', 'modlog'], dashboardPath: 'modules/logger' },
] as const satisfies readonly FeatureDef[];

export type FeatureSlug = (typeof FEATURES)[number]['slug'];

export function getFeature(slug: string): (typeof FEATURES)[number] | undefined {
    return FEATURES.find((feature) => feature.slug === slug);
}
