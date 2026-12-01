import Link from 'next/link';
import { defaultLocale, getDictionary, localePath } from '../../lib/i18n';

export default function NotFound(): React.JSX.Element {
    // not-found no recibe params: se usa el idioma por defecto.
    const dict = getDictionary(defaultLocale);
    return (
        <div className="page">
            <div className="container not-found">
                <p className="eyebrow">404</p>
                <h1 className="heading__title">{dict.notFound.title}</h1>
                <p className="heading__text">{dict.notFound.text}</p>
                <Link href={localePath(defaultLocale)} className="btn btn-primary">
                    {dict.notFound.cta}
                </Link>
            </div>
        </div>
    );
}
