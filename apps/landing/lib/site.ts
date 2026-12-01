/** Constantes públicas del sitio. Las variables NEXT_PUBLIC_* se incrustan en el build. */
export const SITE = {
    name: 'Split',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:5117',
    repo: 'https://github.com/srfilif/split',
    creator: {
        name: 'SrFilif',
        website: 'https://www.srfilif.dev',
        github: 'https://github.com/srfilif',
        x: 'https://x.com/srfilif',
        linkedin: 'https://www.linkedin.com/in/srfilif/',
    },
} as const;

/** API pública (stats, sesión). En desarrollo cae al puerto local; en producción debe definirse en el build. */
export function apiUrl(): string {
    return process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : '');
}

export function dashboardUrl(): string {
    return process.env.NEXT_PUBLIC_DASHBOARD_URL || 'http://localhost:5173';
}
