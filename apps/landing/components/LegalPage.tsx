import type { Dictionary } from '../lib/i18n';

type Section = { heading: string; paragraphs?: string[]; list?: string[] };
type Doc = { title: string; date: string; intro: string; sections: Section[] };

export function LegalPage(props: { doc: Doc; updatedLabel: Dictionary['legal']['updated'] }): React.JSX.Element {
    const { doc } = props;
    return (
        <article className="container legal">
            <h1 className="heading__title">{doc.title}</h1>
            <p className="legal__updated">
                {props.updatedLabel}: {doc.date}
            </p>
            <p>{doc.intro}</p>
            {doc.sections.map((section) => (
                <section key={section.heading}>
                    <h2>{section.heading}</h2>
                    {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                    {section.list ? (
                        <ul>
                            {section.list.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    ) : null}
                </section>
            ))}
        </article>
    );
}
