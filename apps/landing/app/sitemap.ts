import type { MetadataRoute } from 'next';
import { FEATURES } from '../lib/features';
import { locales, localePath } from '../lib/i18n';
import { SITE } from '../lib/site';

export const dynamic = 'force-static';

const PAGES = ['', 'features', 'commands', 'privacy', 'terms', ...FEATURES.map((feature) => `features/${feature.slug}`)];

export default function sitemap(): MetadataRoute.Sitemap {
    return PAGES.flatMap((page) =>
        locales.map((locale) => ({
            url: `${SITE.url}${localePath(locale, page)}`,
            changeFrequency: page === '' ? ('weekly' as const) : ('monthly' as const),
            priority: page === '' ? 1 : page.startsWith('features/') ? 0.6 : 0.8,
            alternates: { languages: Object.fromEntries(locales.map((code) => [code, `${SITE.url}${localePath(code, page)}`])) },
        })),
    );
}
