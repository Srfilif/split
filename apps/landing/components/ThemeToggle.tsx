'use client';

import { useEffect, useState } from 'react';
import type { Dictionary } from '../lib/i18n';

type Theme = 'system' | 'light' | 'dark';
const ORDER: Theme[] = ['system', 'light', 'dark'];

function resolve(theme: Theme): 'light' | 'dark' {
    if (theme !== 'system') return theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(theme: Theme): void {
    document.documentElement.dataset.theme = resolve(theme);
}

function readStored(): Theme {
    try {
        const stored = localStorage.getItem('theme');
        return stored === 'light' || stored === 'dark' ? stored : 'system';
    } catch {
        return 'system';
    }
}

const ICONS: Record<Theme, React.JSX.Element> = {
    system: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="4" width="18" height="12" rx="2" />
            <path d="M8 20h8M12 16v4" />
        </svg>
    ),
    light: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
    ),
    dark: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
    ),
};

/** Alterna sistema → claro → oscuro. El estado inicial lo pone un script en <head> para evitar el parpadeo. */
export function ThemeToggle(props: { labels: Dictionary['header'] }): React.JSX.Element {
    const [theme, setTheme] = useState<Theme>('system');

    useEffect(() => {
        const stored = readStored();
        setTheme(stored);
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = (): void => {
            if (readStored() === 'system') apply('system');
        };
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, []);

    const label = { system: props.labels.themeSystem, light: props.labels.themeLight, dark: props.labels.themeDark }[theme];

    return (
        <button
            type="button"
            className="icon-btn"
            aria-label={`${props.labels.theme}: ${label}`}
            title={`${props.labels.theme}: ${label}`}
            onClick={() => {
                const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length] as Theme;
                setTheme(next);
                try {
                    if (next === 'system') localStorage.removeItem('theme');
                    else localStorage.setItem('theme', next);
                } catch {
                    // Sin almacenamiento: el tema solo dura la sesión.
                }
                apply(next);
            }}
        >
            {ICONS[theme]}
        </button>
    );
}
