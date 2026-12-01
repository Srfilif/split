interface Props {
    inviteUrl: string | null;
    dashboardUrl: string;
}

export function FinalCta(props: Props): React.JSX.Element {
    return (
        <section className="final-cta">
            <div className="container final-cta-inner">
                <h2 className="section-title">Menos tiempo configurando, más tiempo con tu comunidad.</h2>
                <p className="lead">Añade Split, abre el dashboard y activa solo lo que necesites.</p>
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
