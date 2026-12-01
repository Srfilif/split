'use client';

import { useEffect, useState } from 'react';
import type { PublicStats } from '@split/contracts';
import type { Dictionary, Locale } from '../lib/i18n';

type Stats = Pick<PublicStats, 'online' | 'guilds' | 'users' | 'commands'>;

function isStats(value: unknown): value is Stats {
    const stats = value as Partial<Stats> | null;
    return typeof stats?.guilds === 'number' && typeof stats.users === 'number' && typeof stats.commands === 'number' && typeof stats.online === 'boolean';
}

/** Estadísticas del bot: valores del build y refresco desde la API cada minuto. Sin datos reales no se muestra nada. */
export function LiveStats(props: { initial: Stats; api: string; locale: Locale; labels: Dictionary['stats'] }): React.JSX.Element {
    const [stats, setStats] = useState<Stats>(props.initial);

    useEffect(() => {
        let cancelled = false;
        async function refresh(): Promise<void> {
            try {
                const res = await fetch(`${props.api}/api/public/stats`);
                if (!res.ok) return;
                const body: unknown = await res.json();
                if (!cancelled && isStats(body)) setStats(body);
            } catch {
                // Se conservan los valores del build.
            }
        }
        void refresh();
        const timer = setInterval(() => void refresh(), 60_000);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [props.api]);

    if (!stats.online && stats.guilds === 0 && stats.users === 0) return <></>;

    const format = (value: number): string => value.toLocaleString(props.locale === 'es' ? 'es-ES' : 'en-US');
    const items = [
        { label: props.labels.guilds, value: format(stats.guilds) },
        { label: props.labels.users, value: format(stats.users) },
        { label: props.labels.commands, value: format(stats.commands) },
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
                    <span className={stats.online ? 'dot is-on' : 'dot'} aria-hidden />
                    {stats.online ? props.labels.online : props.labels.offline}
                </dd>
                <dt>{props.labels.status}</dt>
            </div>
        </dl>
    );
}
