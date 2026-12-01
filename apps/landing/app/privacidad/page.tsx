import type { Metadata } from 'next';
import { LegalPage } from '../../components/LegalPage';

export const metadata: Metadata = { title: 'Política de privacidad · Split' };

export default function PrivacyPage(): React.JSX.Element {
    return (
        <LegalPage title="Política de privacidad" updated="1 de diciembre de 2026">
            <p>
                Esta política explica qué datos trata Split, el bot de Discord y su dashboard, y para qué. Si
                alojas tu propia instancia, quien la opera es el responsable de sus datos.
            </p>

            <h2>Datos que se guardan</h2>
            <ul>
                <li>Identificadores de Discord: ID de servidor, de canales, de roles y de usuarios.</li>
                <li>
                    La configuración que defines de cada módulo (bienvenidas, moderación, niveles, economía,
                    tickets, sorteos, etc.).
                </li>
                <li>
                    Datos que generan los módulos cuando los activas: casos de moderación y advertencias (con su
                    motivo), XP y niveles, saldo y transacciones de economía, entradas de sorteos, votos, tickets,
                    recordatorios y quién invitó a cada miembro.
                </li>
                <li>
                    AutoMod puede guardar un fragmento del mensaje que activó un filtro, y el logger puede
                    registrar mensajes editados o borrados en el canal que elijas.
                </li>
                <li>
                    Al iniciar sesión en el dashboard: tu ID, nombre y avatar de Discord y la lista de servidores
                    que puedes gestionar, solo durante la sesión.
                </li>
            </ul>

            <h2>Qué no se hace</h2>
            <ul>
                <li>No se venden ni se ceden los datos a terceros.</li>
                <li>No se usan para publicidad ni para perfilado.</li>
                <li>El dashboard no guarda tu contraseña de Discord: el acceso es por OAuth2.</li>
            </ul>

            <h2>Para qué se usan</h2>
            <p>
                Únicamente para ofrecer las funciones del bot en tu servidor y para mantener su seguridad y
                estabilidad.
            </p>

            <h2>Conservación y borrado</h2>
            <p>
                Los datos de un servidor se conservan mientras el bot esté en él. Si el bot sale o lo expulsan, todos
                los datos de ese servidor (configuración, casos, niveles, economía, tickets, formularios y sus
                respuestas, verificación, roles y registros) se eliminan automáticamente a los 30 días. Si vuelves a
                añadir el bot antes de ese plazo, el borrado se cancela y todo sigue como estaba.
            </p>
            <p>
                Los administradores también pueden borrar datos desde los comandos y el dashboard de cada módulo.
                Hay un contador global de uso por usuario (nombre de usuario y número de comandos ejecutados) que no
                depende de ningún servidor y no se elimina con él. Para pedir el borrado de tus datos como usuario,
                abre una solicitud en el <a href="https://github.com/srfilif/split/issues">repositorio</a>.
            </p>

            <h2>Seguridad</h2>
            <p>
                Los accesos al dashboard usan sesiones firmadas y la API limita las peticiones. Las
                vulnerabilidades se reportan de forma privada según el archivo SECURITY del repositorio.
            </p>

            <h2>Cambios</h2>
            <p>Si esta política cambia, se actualizará esta página con la nueva fecha.</p>
        </LegalPage>
    );
}
