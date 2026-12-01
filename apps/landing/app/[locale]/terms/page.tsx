import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalPage } from '../../../components/LegalPage';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    if (!isLocale(locale)) return {};
    return {
        title: getDictionary(locale).legal.terms.title,
        alternates: { canonical: localePath(locale, 'terms'), languages: { es: localePath('es', 'terms'), en: localePath('en', 'terms') } },
    };
}

export default async function TermsPage(props: { params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
    const { locale } = await props.params;
    if (!isLocale(locale)) notFound();
    const legal = getDictionary(locale).legal;
    return (
        <div className="page">
            <LegalPage doc={legal.terms} updatedLabel={legal.updated} />
        </div>
    );
}
