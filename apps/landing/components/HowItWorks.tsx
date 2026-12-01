interface Props {
    inviteUrl: string | null;
    dashboardUrl: string;
}

export function HowItWorks(props: Props): React.JSX.Element {
    const steps = [
        { title: '1. Añade el bot', text: 'Un clic y Split entra en tu servidor con los permisos que necesita.' },
        { title: '2. Configura en el dashboard', text: 'Cada módulo tiene su formulario: sin comandos crípticos ni ficheros.' },
        { title: '3. Listo', text: 'La moderación, los niveles y la economía empiezan a funcionar al momento.' },
    ];

    return (
        <section id="empezar" className="container section">
            <h2 className="section-title center">Empieza en un minuto</h2>
            <div className="steps-grid">
                {steps.map((step) => (
                    <div key={step.title} className="card">
                        <h3 className="feature-title">{step.title}</h3>
                        <p className="feature-text">{step.text}</p>
                    </div>
                ))}
            </div>
            <div className="cta-row">
                {props.inviteUrl ? (
                    <a href={props.inviteUrl} className="btn btn-lg btn-primary">
                        Añadir a Discord
                    </a>
                ) : null}
                <a href={props.dashboardUrl} className="btn btn-lg btn-outline">
                    Abrir dashboard
                </a>
            </div>
        </section>
    );
}
