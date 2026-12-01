'use client';

import { useEffect } from 'react';
import { defaultLocale, isLocale, localePath } from '../../lib/i18n';

/** "/" → idioma guardado, si no el del navegador, si no el predeterminado. */
export default function RootRedirect(): React.JSX.Element {
    useEffect(() => {
        let saved: string | null = null;
        try {
            saved = localStorage.getItem('lang');
        } catch {
            // Sin almacenamiento: se usa el idioma del navegador.
        }
        const browser = navigator.language.slice(0, 2).toLowerCase();
        const target = saved && isLocale(saved) ? saved : isLocale(browser) ? browser : defaultLocale;
        window.location.replace(`${localePath(target)}${window.location.hash}`);
    }, []);

    return <p style={{ fontFamily: 'system-ui', padding: '2rem' }}>Split…</p>;
}
