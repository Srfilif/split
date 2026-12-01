interface Props {
    inviteUrl: string | null;
    dashboardUrl: string;
}

export function SiteHeader(props: Props): React.JSX.Element {
    return (
        <header className="site-header">
            <div className="container site-header-inner">
                <a href="#inicio" className="brand">Split</a>
                <nav className="nav">
                    <a href="#caracteristicas">Características</a>
                    <a href="#comandos">Comandos</a>
                    <a href="#empezar">Empezar</a>
                    <a href={props.dashboardUrl}>Dashboard</a>
                </nav>
                {props.inviteUrl ? (
                    <a href={props.inviteUrl} className="btn btn-primary">
                        Añadir bot
                    </a>
                ) : null}
            </div>
        </header>
    );
}
