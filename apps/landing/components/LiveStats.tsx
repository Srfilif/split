'use client';

import { useEffect, useState } from 'react';
import { publicStatsSchema } from '@split/contracts';
import type { PublicStats } from '@split/contracts';

function formatNumber(value: number): string {
    return value.toLocaleString('es-ES');
}

export function LiveStats(props: { initial: PublicStats; apiBaseUrl: string }): React.JSX.Element {
    const [stats, setStats] = useState<PublicStats>(props.initial);

    useEffect(() => {
        let cancelled = false;
        async function refresh(): Promise<void> {
            try {
                const res = await fetch(`${props.apiBaseUrl}/api/public/stats`);
                if (!res.ok) return;
                const parsed = publicStatsSchema.safeParse(await res.json());
                if (!cancelled && parsed.success) setStats(parsed.data);
            } catch {
                // Se conservan los valores del build.
            }
        }
        void refresh();
        const timer = setInterval(() => { void refresh(); }, 60_000);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [props.apiBaseUrl]);

    // Sin datos reales (API caída o sin bot) se oculta el bloque en vez de mostrar ceros.
    if (!stats.online && stats.guilds === 0 && stats.users === 0) return <></>;

    const items = [
        { label: 'servidores', value: formatNumber(stats.guilds) },
        { label: 'usuarios', value: formatNumber(stats.users) },
        { label: 'comandos', value: formatNumber(stats.commands) },
    ];

    return (
        <dl className="live-stats">
            {items.map((item) => (
                <div key={item.label}>
                    <dd>{item.value}</dd>
                    <dt>{item.label}</dt>
                </div>
            ))}
            <div>
                <dd>
                    <span className={`dot ${stats.online ? 'dot-green' : 'dot-gray'}`} aria-hidden />
                    {stats.online ? 'En línea' : 'Offline'}
                </dd>
                <dt>estado</dt>
            </div>
        </dl>
    );
}
