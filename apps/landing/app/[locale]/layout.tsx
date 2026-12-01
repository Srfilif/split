import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteFooter } from '../../components/SiteFooter';
import { SiteHeader } from '../../components/SiteHeader';
import { getMeta } from '../../lib/api';
import { getDictionary, isLocale, locales, localePath } from '../../lib/i18n';
import { SITE, apiUrl, dashboardUrl } from '../../lib/site';
import { body, display, mono } from '../fonts';
import '../globals.css';

export const dynamicParams = false;

export function generateStaticParams(): Array<{ locale: string }> {
    return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
    colorScheme: 'dark light',
    themeColor: [
        { media: '(prefers-color-scheme: dark)', color: '#0B0D17' },
        { media: '(prefers-color-scheme: light)', color: '#F7F8FC' },
    ],
};

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    if (!isLocale(locale)) return {};
    const dict = getDictionary(locale);
    return {
        metadataBase: new URL(SITE.url),
        title: { default: dict.meta.title, template: dict.meta.titleTemplate },
        description: dict.meta.description,
        alternates: {
            canonical: localePath(locale),
            languages: { es: localePath('es'), en: localePath('en'), 'x-default': localePath('es') },
        },
        openGraph: {
            type: 'website',
            siteName: SITE.name,
            title: dict.meta.title,
            description: dict.meta.description,
            locale: locale === 'es' ? 'es_ES' : 'en_US',
            images: [{ url: '/og-image.png', width: 1200, height: 630, alt: SITE.name }],
        },
        twitter: { card: 'summary_large_image', title: dict.meta.title, description: dict.meta.description, images: ['/og-image.png'] },
        icons: {
            icon: [
                { url: '/favicon.svg', type: 'image/svg+xml' },
                { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
            ],
            apple: '/apple-touch-icon.png',
        },
        manifest: '/site.webmanifest',
    };
}

/** Fija el tema antes del primer pintado (evita el parpadeo claro/oscuro). */
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');var d=t==='light'||t==='dark'?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=d}catch(e){document.documentElement.dataset.theme='dark'}})()`;

export default async function LocaleLayout(props: { children: ReactNode; params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
    const { locale } = await props.params;
    if (!isLocale(locale)) notFound();
    const dict = getDictionary(locale);
    const meta = await getMeta();

    return (
        <html lang={locale} data-theme="dark" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
            <head>
                <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
            </head>
            <body>
                <SiteHeader locale={locale} dict={{ nav: dict.nav, header: dict.header }} inviteUrl={meta.inviteUrl} dashboard={dashboardUrl()} api={apiUrl()} />
                <main id="main">{props.children}</main>
                <SiteFooter locale={locale} dict={{ footer: dict.footer, nav: dict.nav, creator: dict.creator }} dashboard={dashboardUrl()} inviteUrl={meta.inviteUrl} />
            </body>
        </html>
    );
}
