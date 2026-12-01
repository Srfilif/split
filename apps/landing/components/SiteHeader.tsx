'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { localePath } from '../lib/i18n';
import type { Dictionary, Locale } from '../lib/i18n';
import { LangSwitcher } from './LangSwitcher';
import { SessionMenu } from './SessionMenu';
import { ThemeToggle } from './ThemeToggle';

interface Props {
    locale: Locale;
    dict: Pick<Dictionary, 'nav' | 'header'>;
    inviteUrl: string | null;
    dashboard: string;
    api: string;
}

export function SiteHeader(props: Props): React.JSX.Element {
    const { locale, dict } = props;
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const pathname = usePathname();

    // El menú móvil se cierra al navegar.
    useEffect(() => setOpen(false), [pathname]);
    useEffect(() => {
        const onScroll = (): void => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const links: Array<{ href: string; label: string; external?: boolean }> = [
        { href: localePath(locale, 'features'), label: dict.nav.features },
        { href: localePath(locale, 'commands'), label: dict.nav.commands },
        { href: `${props.dashboard}/guilds`, label: dict.nav.dashboard, external: true },
        { href: `${localePath(locale)}#creator`, label: dict.nav.creator },
        { href: `${localePath(locale)}#faq`, label: dict.nav.faq },
    ];

    const actions = (
        <>
            <LangSwitcher locale={locale} label={dict.header.language} />
            <ThemeToggle labels={dict.header} />
            <SessionMenu labels={dict.header} api={props.api} dashboard={props.dashboard} inviteUrl={props.inviteUrl} />
        </>
    );

    return (
        <header className={scrolled ? 'header is-scrolled' : 'header'}>
            <a className="skip-link" href="#main">
                {dict.nav.skip}
            </a>
            <div className="container header__inner">
                <Link href={localePath(locale)} className="brand" aria-label="Split">
                    <img src="/brand/symbol.svg" alt="" width={30} height={30} />
                    <span>Split</span>
                </Link>
                <nav className="nav" aria-label="Principal">
                    {links.map((link) =>
                        link.external ? (
                            <a key={link.href} href={link.href}>
                                {link.label}
                            </a>
                        ) : (
                            <Link key={link.href} href={link.href}>
                                {link.label}
                            </Link>
                        ),
                    )}
                </nav>
                <div className="header__actions">{actions}</div>
                <button type="button" className="icon-btn menu-btn" aria-expanded={open} aria-controls="mobile-menu" aria-label={dict.nav.menu} onClick={() => setOpen(!open)}>
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                        {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
                    </svg>
                </button>
            </div>
            {open ? (
                <div id="mobile-menu" className="mobile-menu">
                    <nav aria-label="Móvil">
                        {links.map((link) => (
                            <a key={link.href} href={link.href}>
                                {link.label}
                            </a>
                        ))}
                    </nav>
                    <div className="mobile-menu__actions">{actions}</div>
                </div>
            ) : null}
        </header>
    );
}
