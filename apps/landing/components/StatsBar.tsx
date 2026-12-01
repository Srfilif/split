'use client';

import { useEffect, useState } from 'react';
import { publicStatsSchema } from '@split/contracts';
import type { PublicStats } from '@split/contracts';

interface Props {
    initial: PublicStats;
    apiBaseUrl: string;
}

function formatNumber(value: number): string {
    return value.toLocaleString('es-ES');
}

export function StatsBar(props: Props): React.JSX.Element {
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

    const cards = [
        { label: 'Servidores', value: formatNumber(stats.guilds) },
        { label: 'Usuarios', value: formatNumber(stats.users) },
        { label: 'Comandos', value: formatNumber(stats.commands) },
    ];

    return (
        <div className="stats-grid">
            {cards.map((card) => (
                <div key={card.label} className="card center">
                    <p className="stat-value">{card.value}</p>
                    <p className="stat-label">{card.label}</p>
                </div>
            ))}
            <div className="card center">
                <p className="stat-value">
                    <span className={`dot ${stats.online ? 'dot-green' : 'dot-gray'}`} aria-hidden />
                    {stats.online ? 'En línea' : 'Offline'}
                </p>
                <p className="stat-label">Estado</p>
            </div>
        </div>
    );
}
