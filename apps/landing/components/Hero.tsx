import type { PublicStats } from '@split/contracts';
import { StatsBar } from './StatsBar';

interface Props {
    inviteUrl: string | null;
    dashboardUrl: string;
    stats: PublicStats;
    apiBaseUrl: string;
}

export function Hero(props: Props): React.JSX.Element {
    return (
        <section id="inicio" className="container hero">
            <h1 className="hero-title">El bot todo en uno para tu servidor de Discord</h1>
            <p className="hero-sub">
                Moderación completa, niveles, economía, tickets, giveaways y mucho más.
                Configúralo todo sin comandos desde el dashboard.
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
                <a href="#comandos" className="btn btn-lg btn-outline">
                    Ver comandos
                </a>
                <a href={props.dashboardUrl} className="btn-link">
                    Abrir dashboard →
                </a>
            </div>
            <StatsBar initial={props.stats} apiBaseUrl={props.apiBaseUrl} />
        </section>
    );
}
