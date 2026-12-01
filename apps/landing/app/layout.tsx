import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
    title: 'Split — Bot multifuncional de Discord',
    description: 'Moderación, niveles, economía, tickets, giveaways y mucho más. Configúralo todo sin comandos desde el dashboard.',
    openGraph: {
        title: 'Split — Bot multifuncional de Discord',
        description: 'Moderación, niveles, economía, tickets, giveaways y mucho más.',
        type: 'website',
    },
};

export default function RootLayout(props: { children: ReactNode }): React.JSX.Element {
    return (
        <html lang="es">
            <body>{props.children}</body>
        </html>
    );
}
