const MODULES = ['Resumen', 'Moderación', 'AutoMod', 'Bienvenidas', 'Niveles', 'Tickets'];

export function DashboardPreview(props: { dashboardUrl: string }): React.JSX.Element {
    return (
        <section id="dashboard" className="section section-alt">
            <div className="container dash-grid">
                <div>
                    <p className="eyebrow">Dashboard</p>
                    <h2 className="section-title">Configura sin escribir un solo comando.</h2>
                    <p className="lead">
                        Inicia sesión con Discord, elige tu servidor y activa o ajusta cada módulo con formularios.
                        Los cambios se aplican al momento.
                    </p>
                    <a href={props.dashboardUrl} className="btn btn-outline">Abrir dashboard</a>
                </div>
                <div className="dash-mock" role="img" aria-label="Vista previa del dashboard">
                    <aside>
                        {MODULES.map((name, index) => (
                            <span key={name} className={index === 2 ? 'is-active' : ''}>{name}</span>
                        ))}
                    </aside>
                    <div className="dash-main">
                        <p className="dash-title">AutoMod</p>
                        {['Bloquear invitaciones', 'Filtro de palabras', 'Límite de menciones'].map((label, index) => (
                            <div key={label} className="dash-row">
                                <span>{label}</span>
                                <span className={`switch ${index < 2 ? 'switch-on' : ''}`} />
                            </div>
                        ))}
                        <span className="dash-save">Guardar cambios</span>
                    </div>
                </div>
            </div>
        </section>
    );
}
