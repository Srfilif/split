import type { Metadata } from 'next';
import { LegalPage } from '../../components/LegalPage';

export const metadata: Metadata = { title: 'Términos de servicio · Split' };

export default function TermsPage(): React.JSX.Element {
    return (
        <LegalPage title="Términos de servicio" updated="1 de diciembre de 2026">
            <p>Al añadir Split a un servidor o usar su dashboard aceptas estos términos.</p>

            <h2>Uso permitido</h2>
            <ul>
                <li>Cumple los Términos de servicio y las Directrices de la comunidad de Discord.</li>
                <li>No uses el bot para acosar, spam, evadir sanciones de Discord ni para actividades ilegales.</li>
                <li>
                    Eres responsable de la configuración de tu servidor y de cómo usas las funciones de moderación.
                </li>
            </ul>

            <h2>Servicio</h2>
            <p>
                Split se ofrece tal cual, sin garantías de disponibilidad ni de que esté libre de errores. Puede
                cambiar, limitarse o interrumpirse en cualquier momento.
            </p>

            <h2>Moderación</h2>
            <p>
                Las acciones del bot (kicks, bans, timeouts, borrado de mensajes) las configuran los
                administradores de cada servidor. Quienes mantienen Split no son responsables de decisiones de
                moderación tomadas con él.
            </p>

            <h2>Acceso</h2>
            <p>
                Podemos limitar o retirar el acceso al bot a servidores o usuarios que incumplan estos términos o
                abusen del servicio.
            </p>

            <h2>Código abierto</h2>
            <p>
                El software se distribuye con licencia MIT; la licencia aplica al código, no al servicio alojado.
                El proyecto no está afiliado a Discord Inc.
            </p>

            <h2>Privacidad y contacto</h2>
            <p>
                El tratamiento de datos se describe en la <a href="/privacidad">política de privacidad</a>. Para
                dudas, abre una solicitud en el <a href="https://github.com/srfilif/split/issues">repositorio</a>.
            </p>
        </LegalPage>
    );
}
