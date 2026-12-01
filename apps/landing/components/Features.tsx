const FEATURES = [
    {
        icon: '🛡️',
        title: 'Moderación completa',
        text: 'Warns, bans, kicks, timeouts y tempbans con casos numerados, historial y estadísticas por moderador.',
    },
    {
        icon: '⚙️',
        title: 'AutoMod real',
        text: 'Anti-invites, anti-links, filtro de palabras con anti-evasión, anti-spam, anti-menciones y strikes.',
    },
    {
        icon: '🏆',
        title: 'Niveles y XP',
        text: 'XP por mensajes con cooldown, rangos, leaderboards, recompensas por nivel y zonas sin XP.',
    },
    {
        icon: '💰',
        title: 'Economía',
        text: 'Daily con rachas, trabajo, transferencias, banco y tienda con stock e items que otorgan roles.',
    },
    {
        icon: '🎫',
        title: 'Tickets',
        text: 'Panel de soporte con botones, claim de staff, cierre con transcript y registro de actividad.',
    },
    {
        icon: '🎉',
        title: 'Giveaways',
        text: 'Sorteos con requisitos de rol, finalización automática que sobrevive reinicios y reroll.',
    },
    {
        icon: '🎊',
        title: 'Bienvenidas',
        text: 'Mensajes y embeds configurables con placeholders, DM de bienvenida, autorol y previsualización.',
    },
    {
        icon: '📜',
        title: 'Logger de servidor',
        text: 'Más de 25 eventos registrados por canal: mensajes, miembros, roles, voz, bans y moderación.',
    },
];

export function Features(): React.JSX.Element {
    return (
        <section id="caracteristicas" className="container section">
            <h2 className="section-title center">Todo lo que tu servidor necesita</h2>
            <p className="section-sub center">Ocho sistemas profundos que funcionan juntos desde el primer día.</p>
            <div className="features-grid">
                {FEATURES.map((feature) => (
                    <div key={feature.title} className="card">
                        <p className="feature-icon" aria-hidden>{feature.icon}</p>
                        <h3 className="feature-title">{feature.title}</h3>
                        <p className="feature-text">{feature.text}</p>
                    </div>
                ))}
            </div>
        </section>
    );
}
