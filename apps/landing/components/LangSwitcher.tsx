'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { locales, switchLocalePath } from '../lib/i18n';
import type { Locale } from '../lib/i18n';

/** Cambia de idioma conservando la página actual y recuerda la elección para la redirección de "/". */
export function LangSwitcher(props: { locale: Locale; label: string }): React.JSX.Element {
    const pathname = usePathname() ?? '/';

    return (
        <div className="lang" role="group" aria-label={props.label}>
            {locales.map((code) => (
                <Link
                    key={code}
                    href={switchLocalePath(pathname, code)}
                    hrefLang={code}
                    lang={code}
                    aria-current={code === props.locale ? 'true' : undefined}
                    className={code === props.locale ? 'lang__item is-active' : 'lang__item'}
                    onClick={() => {
                        try {
                            localStorage.setItem('lang', code);
                        } catch {
                            // Sin almacenamiento: la próxima visita usará el idioma del navegador.
                        }
                    }}
                >
                    {code.toUpperCase()}
                </Link>
            ))}
        </div>
    );
}
