export function SiteFooter(props: { inviteUrl: string | null; dashboardUrl: string }): React.JSX.Element {
    return (
        <footer className="site-footer">
            <div className="container footer-inner">
                <div>
                    <span className="footer-brand">
                        <img src="/brand/symbol.svg" alt="" /> Split
                    </span>
                    <p className="footer-note">Divide el trabajo. Multiplica tu comunidad.</p>
                </div>
                <nav className="footer-links" aria-label="Pie">
                    <a href="/#caracteristicas">Características</a>
                    <a href="/#comandos">Comandos</a>
                    <a href={props.dashboardUrl}>Dashboard</a>
                    {props.inviteUrl ? <a href={props.inviteUrl}>Añadir bot</a> : null}
                    <a href="/privacidad">Privacidad</a>
                    <a href="/terminos">Términos</a>
                    <a href="https://github.com/srfilif/split">GitHub</a>
                </nav>
            </div>
            <div className="container footer-legal">
                <p>Hecho por SrFilif. Proyecto de código abierto, no afiliado a Discord Inc.</p>
            </div>
        </footer>
    );
}
