import { Icon } from './Icon';

const SHOWCASE = [
    {
        id: 'moderacion',
        icon: 'moderation',
        title: 'Moderación con historial',
        text: 'Warns, bans, kicks, timeouts y tempbans. Cada acción queda como un caso numerado con moderador, motivo y fecha, y puedes consultar el historial de cualquier usuario.',
        points: ['Casos numerados y estadísticas por moderador', 'Tempbans que sobreviven reinicios', 'Logger con más de 25 eventos por canal'],
        mock: (
            <ul className="panel-list">
                <li><b>#218</b> Timeout · @nocturno <span>2 h</span></li>
                <li><b>#217</b> Warn · @kira <span>spam</span></li>
                <li><b>#216</b> Ban · @raider01 <span>antiraid</span></li>
                <li><b>#215</b> Kick · @pablo <span>insultos</span></li>
            </ul>
        ),
    },
    {
        id: 'proteccion',
        icon: 'automod',
        title: 'Protección automática',
        text: 'AutoMod filtra invitaciones, enlaces, spam y menciones masivas. Antiraid detecta oleadas de entradas y responde con alerta, timeout o kick antes de que tengas que intervenir.',
        points: ['Filtro de palabras con anti-evasión', 'Sistema de strikes con castigos escalonados', 'Detección de join-waves configurable'],
        mock: (
            <ul className="panel-list">
                <li><b>Anti-invites</b> <span className="pill pill-on">Activo</span></li>
                <li><b>Anti-spam</b> <span className="pill pill-on">Activo</span></li>
                <li><b>Antiraid</b> <span className="pill pill-on">8 entradas / 10 s</span></li>
                <li><b>Anti-menciones</b> <span className="pill">Desactivado</span></li>
            </ul>
        ),
    },
    {
        id: 'comunidad',
        icon: 'levels',
        title: 'Comunidad que se queda',
        text: 'Niveles con XP y recompensas, economía con tienda y rachas diarias, tickets con transcript, sorteos, encuestas y trivia. Todo lo que mantiene un servidor activo.',
        points: ['Rangos, leaderboards y roles por nivel', 'Tienda con stock e ítems que dan roles', 'Tickets con claim de staff y cierre con transcript'],
        mock: (
            <ul className="panel-list">
                <li><b>1.</b> @lucia <span>Nivel 42</span></li>
                <li><b>2.</b> @kira <span>Nivel 37</span></li>
                <li><b>3.</b> @pablo <span>Nivel 31</span></li>
                <li><b>4.</b> @nocturno <span>Nivel 28</span></li>
            </ul>
        ),
    },
];

const MORE = [
    ['welcome', 'Bienvenidas', 'Mensajes y embeds con placeholders, DM y autorol.'],
    ['giveaways', 'Sorteos', 'Requisitos de rol, reroll y fin automático.'],
    ['suggestions', 'Sugerencias', 'Votación con botones y respuesta del staff.'],
    ['reactionroles', 'Reaction roles', 'Roles por reacción, sin permisos extra.'],
    ['starboard', 'Starboard', 'Destaca los mejores mensajes de tu comunidad.'],
    ['voice', 'Voz temporal', 'Salas que se crean y se limpian solas.'],
    ['reminders', 'Recordatorios', 'Avisos personales con duración natural.'],
    ['customcommands', 'Comandos propios', 'Respuestas personalizadas desde el dashboard.'],
] as const;

export function Features(): React.JSX.Element {
    return (
        <section id="caracteristicas" className="section">
            <div className="container">
                <p className="eyebrow">Qué hace Split</p>
                <h2 className="section-title">Menos bots, menos pestañas, un solo lugar.</h2>
                <div className="showcase">
                    {SHOWCASE.map((item, index) => (
                        <article key={item.id} className={`show-row ${index % 2 ? 'show-row-flip' : ''}`}>
                            <div className="show-copy">
                                <Icon name={item.icon} className="show-icon" />
                                <h3>{item.title}</h3>
                                <p>{item.text}</p>
                                <ul className="checks">
                                    {item.points.map((point) => <li key={point}>{point}</li>)}
                                </ul>
                            </div>
                            <div className="panel">{item.mock}</div>
                        </article>
                    ))}
                </div>
                <div className="more-grid">
                    {MORE.map(([icon, title, text]) => (
                        <div key={title} className="more-item">
                            <Icon name={icon} />
                            <h4>{title}</h4>
                            <p>{text}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
