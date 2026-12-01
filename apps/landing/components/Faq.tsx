const ITEMS = [
    ['¿Es gratis?', 'Sí. Split es de código abierto con licencia MIT y no tiene funciones de pago.'],
    ['¿Qué permisos necesita?', 'Los que exigen sus módulos: gestionar roles y canales, moderar miembros y leer mensajes para AutoMod y niveles. Puedes quitarle los que no uses.'],
    ['¿Qué datos guarda?', 'Solo la configuración de tu servidor y los datos de sus módulos (casos, niveles, economía).'],
    ['¿Puedo alojarlo yo mismo?', 'Sí. El repositorio incluye Docker Compose y una guía de despliegue en VPS.'],
] as const;

export function Faq(): React.JSX.Element {
    return (
        <section id="faq" className="section section-alt">
            <div className="container faq">
                <p className="eyebrow">Preguntas frecuentes</p>
                <h2 className="section-title">Antes de añadirlo.</h2>
                {ITEMS.map(([question, answer]) => (
                    <details key={question}>
                        <summary>{question}</summary>
                        <p>{answer}</p>
                    </details>
                ))}
            </div>
        </section>
    );
}
