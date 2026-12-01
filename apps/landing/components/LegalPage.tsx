import type { ReactNode } from 'react';
import { SiteHeader } from './SiteHeader';

export function LegalPage(props: { title: string; updated: string; children: ReactNode }): React.JSX.Element {
    return (
        <div className="page">
            <SiteHeader inviteUrl={null} dashboardUrl="/" />
            <main className="section">
                <article className="container legal">
                    <p className="eyebrow">Legal</p>
                    <h1 className="section-title">{props.title}</h1>
                    <p className="legal-updated">Última actualización: {props.updated}</p>
                    {props.children}
                </article>
            </main>
        </div>
    );
}
