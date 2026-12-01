import type { PublicStats } from '@split/contracts';
import { Icon } from './Icon';
import { LiveStats } from './LiveStats';

interface Props {
    inviteUrl: string | null;
    dashboardUrl: string;
    stats: PublicStats;
    apiBaseUrl: string;
}

function ModerationMock(): React.JSX.Element {
    return (
        <div className="mock" role="img" aria-label="Ejemplo de un caso de moderación en Discord">
            <div className="mock-bar">
                <span className="mock-hash">#mod-log</span>
            </div>
            <div className="mock-msg">
                <span className="mock-avatar" />
                <div className="mock-body">
                    <p className="mock-author">
                        Split <span className="mock-tag">BOT</span>
                    </p>
                    <div className="mock-embed">
                        <p className="mock-embed-title">Caso #218 · Timeout</p>
                        <dl className="mock-fields">
                            <div><dt>Usuario</dt><dd>@nocturno</dd></div>
                            <div><dt>Moderador</dt><dd>@lucia</dd></div>
                            <div><dt>Duración</dt><dd>2 horas</dd></div>
                            <div><dt>Motivo</dt><dd>Spam de invitaciones</dd></div>
                        </dl>
                    </div>
                </div>
            </div>
            <div className="mock-cmd">
                <span className="mock-slash">/</span>
                <span>cases <b>usuario:</b> @nocturno</span>
            </div>
        </div>
    );
}

export function Hero(props: Props): React.JSX.Element {
    return (
        <section id="inicio" className="hero">
            <div className="container hero-grid">
                <div>
                    <p className="eyebrow">Bot de Discord · Open source</p>
                    <h1 className="hero-title">
                        Divide el trabajo.
                        <br />
                        <span className="hero-title-accent">Multiplica tu comunidad.</span>
                    </h1>
                    <p className="hero-sub">
                        Moderación, niveles, economía, tickets y sorteos en un solo bot. Lo configuras desde un
                        dashboard, sin aprender comandos de memoria.
                    </p>
                    <div className="cta-row">
                        {props.inviteUrl ? (
                            <a href={props.inviteUrl} className="btn btn-lg btn-primary">
                                Añadir a Discord
                            </a>
                        ) : (
                            <span title="La API no está disponible ahora mismo" className="btn btn-lg btn-disabled">
                                Añadir a Discord
                            </span>
                        )}
                        <a href={props.dashboardUrl} className="btn btn-lg btn-outline">
                            <Icon name="dashboard" /> Abrir dashboard
                        </a>
                    </div>
                    <LiveStats initial={props.stats} apiBaseUrl={props.apiBaseUrl} />
                </div>
                <ModerationMock />
            </div>
        </section>
    );
}
