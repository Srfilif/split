import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CommandsExplorer } from '../../../components/CommandsExplorer';
import { COMMANDS, COMMAND_CATEGORIES } from '../../../lib/commands';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    if (!isLocale(locale)) return {};
    const dict = getDictionary(locale);
    return {
        title: dict.commandsPage.title,
        description: dict.commandsPage.subtitle,
        alternates: { canonical: localePath(locale, 'commands'), languages: { es: localePath('es', 'commands'), en: localePath('en', 'commands') } },
    };
}

export default async function CommandsPage(props: { params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
    const { locale } = await props.params;
    if (!isLocale(locale)) notFound();
    const dict = getDictionary(locale);

    return (
        <div className="page">
            <div className="container">
                <header className="page-head">
                    <p className="eyebrow">{COMMANDS.length}</p>
                    <h1 className="heading__title">{dict.commandsPage.title}</h1>
                    <p className="heading__text">{dict.commandsPage.subtitle}</p>
                    <p className="muted page-head__note">{dict.commandsPage.note}</p>
                </header>
                <CommandsExplorer commands={COMMANDS} categories={COMMAND_CATEGORIES} labels={dict.commandsPage} />
            </div>
        </div>
    );
}
