import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '../../../../components/Icon';
import { getMeta } from '../../../../lib/api';
import { cleanDescription, getCommand } from '../../../../lib/commands';
import { FEATURES, getFeature } from '../../../../lib/features';
import { getDictionary, isLocale, locales, localePath } from '../../../../lib/i18n';
import { dashboardUrl } from '../../../../lib/site';

export const dynamicParams = false;

export function generateStaticParams(): Array<{ locale: string; slug: string }> {
    return locales.flatMap((locale) => FEATURES.map((feature) => ({ locale, slug: feature.slug })));
}

export async function generateMetadata(props: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
    const { locale, slug } = await props.params;
    const feature = getFeature(slug);
    if (!isLocale(locale) || !feature) return {};
    const item = getDictionary(locale).features.items[feature.slug];
    return {
        title: item.name,
        description: `${item.tagline} ${item.summary}`,
        alternates: {
            canonical: localePath(locale, `features/${slug}`),
            languages: { es: localePath('es', `features/${slug}`), en: localePath('en', `features/${slug}`) },
        },
    };
}

export default async function FeaturePage(props: { params: Promise<{ locale: string; slug: string }> }): Promise<React.JSX.Element> {
    const { locale, slug } = await props.params;
    const feature = getFeature(slug);
    if (!isLocale(locale) || !feature) notFound();
    const dict = getDictionary(locale);
    const item = dict.features.items[feature.slug];
    const meta = await getMeta();
    const index = FEATURES.findIndex((entry) => entry.slug === slug);
    const prev = FEATURES[(index - 1 + FEATURES.length) % FEATURES.length];
    const next = FEATURES[(index + 1) % FEATURES.length];
    const related = feature.commands.map((name) => getCommand(name)).filter((command) => command !== undefined);

    const faqLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: item.faq.map((entry) => ({ '@type': 'Question', name: entry.q, acceptedAnswer: { '@type': 'Answer', text: entry.a } })),
    };

    return (
        <div className="page">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
            <div className="container feature">
                <nav className="crumbs" aria-label="breadcrumb">
                    <Link href={localePath(locale, 'features')}>← {dict.features.backToAll}</Link>
                </nav>
                <header className="feature__head">
                    <span className="feature__icon">
                        <Icon name={feature.icon} />
                    </span>
                    <div>
                        <p className="eyebrow">{dict.features.eyebrow}</p>
                        <h1 className="heading__title">{item.name}</h1>
                        <p className="feature__tagline">{item.tagline}</p>
                    </div>
                </header>

                <div className="feature__layout">
                    <div className="feature__main">
                        <p className="lead">{item.description}</p>

                        <h2>{dict.features.highlights}</h2>
                        <ul className="checks">
                            {item.highlights.map((highlight) => (
                                <li key={highlight}>{highlight}</li>
                            ))}
                        </ul>

                        <h2>{dict.features.howItWorks}</h2>
                        <ol className="steps steps--compact">
                            {item.steps.map((step) => (
                                <li key={step}>
                                    <p>{step}</p>
                                </li>
                            ))}
                        </ol>

                        <h2>{dict.features.faqTitle}</h2>
                        <div className="faq faq--inline">
                            {item.faq.map((entry) => (
                                <details key={entry.q}>
                                    <summary>{entry.q}</summary>
                                    <p>{entry.a}</p>
                                </details>
                            ))}
                        </div>
                    </div>

                    <aside className="feature__side">
                        <div className="panel">
                            <h2>{dict.features.commandsTitle}</h2>
                            {related.length === 0 ? (
                                <p className="muted">{dict.features.commandsEmpty}</p>
                            ) : (
                                <ul className="related">
                                    {related.map((command) => (
                                        <li key={command.name}>
                                            <Link href={`${localePath(locale, 'commands')}#${command.name}`}>
                                                <code>/{command.name}</code>
                                                <span>{cleanDescription(command.description)}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div className="panel panel--cta">
                            <h2>{dict.features.ctaTitle}</h2>
                            <p>{dict.features.ctaText}</p>
                            <div className="cta-row">
                                {meta.inviteUrl ? (
                                    <a className="btn btn-primary" href={meta.inviteUrl} target="_blank" rel="noreferrer">
                                        {dict.hero.ctaPrimary}
                                    </a>
                                ) : null}
                                <a className="btn btn-outline" href={`${dashboardUrl()}/guilds`}>
                                    {dict.features.openDashboard}
                                </a>
                            </div>
                        </div>
                    </aside>
                </div>

                <nav className="pager" aria-label="pager">
                    {prev ? (
                        <Link href={localePath(locale, `features/${prev.slug}`)}>
                            <span>←</span> {dict.features.items[prev.slug].name}
                        </Link>
                    ) : null}
                    {next ? (
                        <Link href={localePath(locale, `features/${next.slug}`)}>
                            {dict.features.items[next.slug].name} <span>→</span>
                        </Link>
                    ) : null}
                </nav>
            </div>
        </div>
    );
}
