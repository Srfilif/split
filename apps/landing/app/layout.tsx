import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const viewport: Viewport = { themeColor: '#0B0D17' };

export const metadata: Metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5117'),
    title: 'Split — Bot multifuncional de Discord',
    description: 'Moderación, niveles, economía, tickets, giveaways y mucho más. Configúralo todo sin comandos desde el dashboard.',
    icons: {
        icon: [
            { url: '/favicon.svg', type: 'image/svg+xml' },
            { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
        ],
        apple: '/apple-touch-icon.png',
    },
    manifest: '/site.webmanifest',
    openGraph: {
        images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Split' }],
        title: 'Split — Bot multifuncional de Discord',
        description: 'Moderación, niveles, economía, tickets, giveaways y mucho más.',
        type: 'website',
    },
};

export default function RootLayout(props: { children: ReactNode }): React.JSX.Element {
    return (
        <html lang="es">
            <body suppressHydrationWarning>{props.children}</body>
        </html>
    );
}
