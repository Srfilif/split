import { notFound } from 'next/navigation';
import { LiveStats } from '../../components/LiveStats';
import { CommandsTeaser, CreatorSection, DashboardPreview, Faq, FeatureGrid, FinalCta, Hero, HowItWorks, WhySection } from '../../components/sections';
import { getMeta, getStats } from '../../lib/api';
import { COMMANDS } from '../../lib/commands';
import { getDictionary, isLocale } from '../../lib/i18n';
import { SITE, apiUrl, dashboardUrl } from '../../lib/site';

export default async function HomePage(props: { params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
    const { locale } = await props.params;
    if (!isLocale(locale)) notFound();
    const dict = getDictionary(locale);
    const [meta, stats] = await Promise.all([getMeta(), getStats()]);
    const dashboard = dashboardUrl();

    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: SITE.name,
        applicationCategory: 'CommunicationApplication',
        operatingSystem: 'Discord',
        description: dict.meta.description,
        url: SITE.url,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        author: { '@type': 'Person', name: SITE.creator.name, url: SITE.creator.website },
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
            <Hero locale={locale} dict={dict.hero} inviteUrl={meta.inviteUrl} dashboard={dashboard}>
                <LiveStats initial={stats} api={apiUrl()} locale={locale} labels={dict.stats} />
            </Hero>
            <FeatureGrid locale={locale} dict={dict.features} />
            <WhySection dict={dict.why} />
            <DashboardPreview dict={dict.dashboard} dashboard={dashboard} />
            <CommandsTeaser locale={locale} dict={dict.commandsTeaser} count={COMMANDS.length} />
            <HowItWorks dict={dict.how} />
            <CreatorSection dict={dict.creator} />
            <Faq dict={dict.faq} />
            <FinalCta dict={dict.finalCta} cta={dict.hero} dashboardLabel={dict.dashboard.cta} inviteUrl={meta.inviteUrl} dashboard={dashboard} />
        </>
    );
}
