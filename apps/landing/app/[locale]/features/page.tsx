import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FeatureGrid, FinalCta } from '../../../components/sections';
import { getMeta } from '../../../lib/api';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { dashboardUrl } from '../../../lib/site';

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    if (!isLocale(locale)) return {};
    const dict = getDictionary(locale);
    return {
        title: dict.features.pageTitle,
        description: dict.features.pageSubtitle,
        alternates: { canonical: localePath(locale, 'features'), languages: { es: localePath('es', 'features'), en: localePath('en', 'features') } },
    };
}

export default async function FeaturesPage(props: { params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
    const { locale } = await props.params;
    if (!isLocale(locale)) notFound();
    const dict = getDictionary(locale);
    const meta = await getMeta();

    return (
        <>
            <div className="page">
                <FeatureGrid locale={locale} dict={{ ...dict.features, eyebrow: dict.features.pageTitle, title: dict.features.title, subtitle: dict.features.pageSubtitle }} />
            </div>
            <FinalCta dict={dict.finalCta} cta={dict.hero} dashboardLabel={dict.dashboard.cta} inviteUrl={meta.inviteUrl} dashboard={dashboardUrl()} />
        </>
    );
}
