import Link from 'next/link';
import { FEATURES } from '../lib/features';
import { localePath } from '../lib/i18n';
import type { Dictionary, Locale } from '../lib/i18n';
import { SITE } from '../lib/site';
import { Icon } from './Icon';

export function SectionHeading(props: { eyebrow: string; title: string; text?: string; center?: boolean }): React.JSX.Element {
    return (
        <div className={props.center ? 'heading heading--center' : 'heading'}>
            <p className="eyebrow">{props.eyebrow}</p>
            <h2 className="heading__title">{props.title}</h2>
            {props.text ? <p className="heading__text">{props.text}</p> : null}
        </div>
    );
}

interface InviteProps {
    inviteUrl: string | null;
    dashboard: string;
}

export function Hero(props: InviteProps & { locale: Locale; dict: Dictionary['hero']; children?: React.ReactNode }): React.JSX.Element {
    const { dict } = props;
    return (
        <section className="hero" id="top">
            <div className="container hero__grid">
                <div className="hero__copy">
                    <p className="eyebrow">{dict.eyebrow}</p>
                    <h1 className="hero__title">
                        {dict.title}
                        <br />
                        <span className="gradient-text">{dict.titleAccent}</span>
                    </h1>
                    <p className="hero__sub">{dict.subtitle}</p>
                    <div className="cta-row">
                        {props.inviteUrl ? (
                            <a href={props.inviteUrl} className="btn btn-primary btn-lg" target="_blank" rel="noreferrer">
                                {dict.ctaPrimary}
                            </a>
                        ) : (
                            <span className="btn btn-disabled btn-lg" title={dict.unavailable}>
                                {dict.ctaPrimary}
                            </span>
                        )}
                        <Link href={localePath(props.locale, 'features')} className="btn btn-outline btn-lg">
                            {dict.ctaSecondary}
                        </Link>
                    </div>
                    {props.children}
                </div>
                <div className="mock" role="img" aria-label={dict.mockCase}>
                    <div className="mock__bar"># {dict.mockChannel}</div>
                    <div className="mock__msg">
                        <img className="mock__avatar" src="/brand/symbol.svg" alt="" width={40} height={40} />
                        <div className="mock__body">
                            <p className="mock__author">
                                Split <span className="tag">BOT</span>
                            </p>
                            <div className="embed">
                                <p className="embed__title">{dict.mockCase}</p>
                                <dl className="embed__fields">
                                    <div><dt>{dict.mockUser}</dt><dd>@nocturno</dd></div>
                                    <div><dt>{dict.mockMod}</dt><dd>@lucia</dd></div>
                                    <div><dt>{dict.mockDuration}</dt><dd>{dict.mockDurationValue}</dd></div>
                                    <div><dt>{dict.mockReason}</dt><dd>{dict.mockReasonValue}</dd></div>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

export function FeatureGrid(props: { locale: Locale; dict: Dictionary['features'] }): React.JSX.Element {
    const { dict } = props;
    return (
        <section className="section" id="features">
            <div className="container">
                <SectionHeading eyebrow={dict.eyebrow} title={dict.title} text={dict.subtitle} />
                <ul className="feature-grid">
                    {FEATURES.map((feature) => {
                        const item = dict.items[feature.slug];
                        return (
                            <li key={feature.slug}>
                                <Link href={localePath(props.locale, `features/${feature.slug}`)} className="feature-card">
                                    <span className="feature-card__icon">
                                        <Icon name={feature.icon} />
                                    </span>
                                    <h3>{item.name}</h3>
                                    <p>{item.summary}</p>
                                    <span className="feature-card__more">{dict.learnMore} →</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

export function WhySection(props: { dict: Dictionary['why'] }): React.JSX.Element {
    return (
        <section className="section section--alt">
            <div className="container">
                <SectionHeading eyebrow={props.dict.eyebrow} title={props.dict.title} center />
                <ul className="why-grid">
                    {props.dict.items.map((item, index) => (
                        <li key={item.title} className="why-card">
                            <span className="why-card__num">{String(index + 1).padStart(2, '0')}</span>
                            <h3>{item.title}</h3>
                            <p>{item.text}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

export function DashboardPreview(props: { dict: Dictionary['dashboard']; dashboard: string }): React.JSX.Element {
    const { dict } = props;
    return (
        <section className="section" id="dashboard">
            <div className="container split">
                <div>
                    <SectionHeading eyebrow={dict.eyebrow} title={dict.title} text={dict.text} />
                    <a href={`${props.dashboard}/guilds`} className="btn btn-outline">
                        {dict.cta}
                    </a>
                </div>
                <div className="dash" role="img" aria-label={dict.mockTitle}>
                    <aside>
                        {dict.mockNav.map((name, index) => (
                            <span key={name} className={index === 2 ? 'is-active' : ''}>
                                {name}
                            </span>
                        ))}
                    </aside>
                    <div className="dash__main">
                        <p className="dash__title">{dict.mockTitle}</p>
                        {dict.mockItems.map((label, index) => (
                            <div key={label} className="dash__row">
                                <span>{label}</span>
                                <span className={index < 2 ? 'switch is-on' : 'switch'} />
                            </div>
                        ))}
                        <span className="dash__save">{dict.mockSave}</span>
                    </div>
                </div>
            </div>
        </section>
    );
}

export function CommandsTeaser(props: { locale: Locale; dict: Dictionary['commandsTeaser']; count: number }): React.JSX.Element {
    const { dict } = props;
    const samples = ['/ban', '/rank', '/daily', '/ticket', '/giveaway', '/invites', '/temprole'];
    return (
        <section className="section section--alt">
            <div className="container teaser">
                <div>
                    <SectionHeading eyebrow={dict.eyebrow} title={dict.title} text={dict.text} />
                    <Link href={localePath(props.locale, 'commands')} className="btn btn-primary">
                        {dict.cta} ({props.count})
                    </Link>
                </div>
                <ul className="chips" aria-hidden>
                    {samples.map((sample) => (
                        <li key={sample} className="chip chip--code">
                            {sample}
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

export function HowItWorks(props: { dict: Dictionary['how'] }): React.JSX.Element {
    return (
        <section className="section">
            <div className="container">
                <SectionHeading eyebrow={props.dict.eyebrow} title={props.dict.title} center />
                <ol className="steps">
                    {props.dict.steps.map((step) => (
                        <li key={step.title}>
                            <h3>{step.title}</h3>
                            <p>{step.text}</p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

export function CreatorSection(props: { dict: Dictionary['creator'] }): React.JSX.Element {
    const { dict } = props;
    const links = [
        { label: 'GitHub', href: SITE.creator.github },
        { label: 'X', href: SITE.creator.x },
        { label: 'LinkedIn', href: SITE.creator.linkedin },
    ];
    return (
        <section className="section section--alt" id="creator">
            <div className="container">
                <SectionHeading eyebrow={dict.eyebrow} title={dict.title} />
                <div className="creator">
                    <div className="creator__id">
                        <span className="creator__avatar" aria-hidden>
                            S
                        </span>
                        <div>
                            <p className="creator__name">{SITE.creator.name}</p>
                            <p className="creator__role">{dict.role}</p>
                            <p className="creator__loc">{dict.location}</p>
                        </div>
                    </div>
                    <div className="creator__body">
                        <p>{dict.bio}</p>
                        <h3 className="creator__label">{dict.skillsTitle}</h3>
                        <ul className="chips">
                            {dict.skills.map((skill) => (
                                <li key={skill} className="chip">
                                    {skill}
                                </li>
                            ))}
                        </ul>
                        <h3 className="creator__label">{dict.projectsTitle}</h3>
                        <ul className="creator__projects">
                            {dict.projects.map((project) => (
                                <li key={project.name}>
                                    <strong>{project.name}</strong> — {project.text}
                                </li>
                            ))}
                        </ul>
                        <div className="cta-row">
                            <a className="btn btn-primary" href={SITE.creator.website} target="_blank" rel="noreferrer">
                                {dict.visit}
                            </a>
                            {links.map((link) => (
                                <a key={link.label} className="btn btn-ghost" href={link.href} target="_blank" rel="noreferrer">
                                    {link.label}
                                </a>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

export function Faq(props: { dict: Dictionary['faq']; id?: string }): React.JSX.Element {
    return (
        <section className="section" id={props.id ?? 'faq'}>
            <div className="container faq">
                <SectionHeading eyebrow={props.dict.eyebrow} title={props.dict.title} />
                {props.dict.items.map((item) => (
                    <details key={item.q}>
                        <summary>{item.q}</summary>
                        <p>{item.a}</p>
                    </details>
                ))}
            </div>
        </section>
    );
}

export function FinalCta(props: InviteProps & { dict: Dictionary['finalCta']; cta: Dictionary['hero']; dashboardLabel: string }): React.JSX.Element {
    return (
        <section className="final-cta">
            <div className="container final-cta__inner">
                <h2 className="heading__title">{props.dict.title}</h2>
                <p className="heading__text">{props.dict.text}</p>
                <div className="cta-row cta-row--center">
                    {props.inviteUrl ? (
                        <a href={props.inviteUrl} className="btn btn-primary btn-lg" target="_blank" rel="noreferrer">
                            {props.cta.ctaPrimary}
                        </a>
                    ) : null}
                    <a href={`${props.dashboard}/guilds`} className="btn btn-outline btn-lg">
                        {props.dashboardLabel}
                    </a>
                </div>
            </div>
        </section>
    );
}
