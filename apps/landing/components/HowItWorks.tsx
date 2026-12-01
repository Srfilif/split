interface Props {
    inviteUrl: string | null;
    dashboardUrl: string;
}

const STEPS = [
    ['Añade el bot', 'Un clic y Split entra en tu servidor con los permisos que necesita.'],
    ['Configura los módulos', 'Cada sistema tiene su formulario en el dashboard, sin ficheros ni comandos crípticos.'],
    ['Deja que trabaje', 'Moderación, niveles y economía funcionan desde el primer minuto.'],
] as const;

export function HowItWorks(props: Props): React.JSX.Element {
    return (
        <section id="empezar" className="section">
            <div className="container">
                <p className="eyebrow">Empezar</p>
                <h2 className="section-title">Listo en tres pasos.</h2>
                <ol className="steps">
                    {STEPS.map(([title, text]) => (
                        <li key={title}>
                            <h3>{title}</h3>
                            <p>{text}</p>
                        </li>
                    ))}
                </ol>
                <div className="cta-row">
                    {props.inviteUrl ? (
                        <a href={props.inviteUrl} className="btn btn-lg btn-primary">Añadir a Discord</a>
                    ) : null}
                    <a href={props.dashboardUrl} className="btn btn-lg btn-outline">Abrir dashboard</a>
                </div>
            </div>
        </section>
    );
}
