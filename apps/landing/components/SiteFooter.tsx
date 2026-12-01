import Link from 'next/link';
import { localePath } from '../lib/i18n';
import type { Dictionary, Locale } from '../lib/i18n';
import { SITE } from '../lib/site';

export function SiteFooter(props: { locale: Locale; dict: Pick<Dictionary, 'footer' | 'nav' | 'creator'>; dashboard: string; inviteUrl: string | null }): React.JSX.Element {
    const { dict, locale } = props;
    return (
        <footer className="footer">
            <div className="container footer__grid">
                <div className="footer__brand">
                    <span className="brand">
                        <img src="/brand/symbol.svg" alt="" width={28} height={28} />
                        <span>Split</span>
                    </span>
                    <p>{dict.footer.tagline}</p>
                </div>
                <nav aria-label={dict.footer.product}>
                    <h2>{dict.footer.product}</h2>
                    <ul>
                        <li><Link href={localePath(locale, 'features')}>{dict.nav.features}</Link></li>
                        <li><Link href={localePath(locale, 'commands')}>{dict.nav.commands}</Link></li>
                        <li><a href={`${props.dashboard}/guilds`}>{dict.nav.dashboard}</a></li>
                    </ul>
                </nav>
                <nav aria-label={dict.footer.resources}>
                    <h2>{dict.footer.resources}</h2>
                    <ul>
                        <li><a href={SITE.repo} target="_blank" rel="noreferrer">{dict.footer.github}</a></li>
                        <li><Link href={localePath(locale, 'privacy')}>{dict.footer.privacy}</Link></li>
                        <li><Link href={localePath(locale, 'terms')}>{dict.footer.terms}</Link></li>
                    </ul>
                </nav>
                <nav aria-label={dict.nav.creator}>
                    <h2>{dict.nav.creator}</h2>
                    <ul>
                        <li><a href={SITE.creator.website} target="_blank" rel="noreferrer">{SITE.creator.name}</a></li>
                        <li><a href={SITE.creator.github} target="_blank" rel="noreferrer">GitHub</a></li>
                        <li><a href={SITE.creator.x} target="_blank" rel="noreferrer">X</a></li>
                        <li><a href={SITE.creator.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
                    </ul>
                </nav>
            </div>
            <div className="container footer__legal">
                <p>
                    © {new Date().getFullYear()} Split · {dict.footer.madeBy}{' '}
                    <a href={SITE.creator.website} target="_blank" rel="noreferrer">
                        {SITE.creator.name}
                    </a>
                </p>
                <p>{dict.footer.rights}</p>
            </div>
        </footer>
    );
}
