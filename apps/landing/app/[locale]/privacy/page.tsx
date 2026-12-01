import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalPage } from '../../../components/LegalPage';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    if (!isLocale(locale)) return {};
    return {
        title: getDictionary(locale).legal.privacy.title,
        alternates: { canonical: localePath(locale, 'privacy'), languages: { es: localePath('es', 'privacy'), en: localePath('en', 'privacy') } },
    };
}

export default async function PrivacyPage(props: { params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
    const { locale } = await props.params;
    if (!isLocale(locale)) notFound();
    const legal = getDictionary(locale).legal;
    return (
        <div className="page">
            <LegalPage doc={legal.privacy} updatedLabel={legal.updated} />
        </div>
    );
}
