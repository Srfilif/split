import localFont from 'next/font/local';

/** Tipografías de la marca servidas por Next (sin peticiones a Google Fonts). */
export const display = localFont({
    src: [
        { path: './brand/fonts/space-grotesk-latin-500-normal.woff2', weight: '500' },
        { path: './brand/fonts/space-grotesk-latin-700-normal.woff2', weight: '700' },
    ],
    variable: '--font-display',
    display: 'swap',
});

export const body = localFont({
    src: [
        { path: './brand/fonts/inter-latin-400-normal.woff2', weight: '400' },
        { path: './brand/fonts/inter-latin-500-normal.woff2', weight: '500' },
        { path: './brand/fonts/inter-latin-600-normal.woff2', weight: '600' },
    ],
    variable: '--font-body',
    display: 'swap',
});

export const mono = localFont({
    src: [
        { path: './brand/fonts/jetbrains-mono-latin-400-normal.woff2', weight: '400' },
        { path: './brand/fonts/jetbrains-mono-latin-600-normal.woff2', weight: '600' },
    ],
    variable: '--font-mono',
    display: 'swap',
});
