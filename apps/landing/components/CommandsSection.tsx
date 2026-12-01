'use client';

import { useMemo, useState } from 'react';
import type { PublicCommands } from '@split/contracts';

function label(key: string): string {
    return key.charAt(0).toUpperCase() + key.slice(1);
}

export function CommandsSection(props: { commands: PublicCommands }): React.JSX.Element {
    const [query, setQuery] = useState('');
    const needle = query.trim().toLowerCase();

    const categories = useMemo(() => {
        const entries = Object.entries(props.commands.categories);
        if (needle === '') return entries;
        return entries
            .map(([name, commands]) => [
                name,
                commands.filter((command) =>
                    command.name.toLowerCase().includes(needle) || command.description.toLowerCase().includes(needle),
                ),
            ] as const)
            .filter(([, commands]) => commands.length > 0);
    }, [props.commands, needle]);

    const total = categories.reduce((sum, [, commands]) => sum + commands.length, 0);

    return (
        <section id="comandos" className="container section">
            <h2 className="section-title center">Comandos</h2>
            <p className="section-sub center">
                {`${total} comandos slash organizados por categoría. Escribe para filtrar.`}
            </p>
            <div className="search-wrap">
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar comando… (p. ej. ban, daily, hug)"
                    aria-label="Buscar comando"
                    className="search-input"
                />
            </div>
            {categories.length === 0 ? (
                <p className="empty-note">
                    {needle === '' ? 'Los comandos aparecerán aquí cuando la API esté disponible.' : 'Sin resultados para esta búsqueda.'}
                </p>
            ) : (
                <div className="commands-grid">
                    {categories.map(([name, commands]) => (
                        <div key={name} className="card">
                            <h3 className="feature-title">
                                {label(name)} <span className="command-count">({commands.length})</span>
                            </h3>
                            <ul className="command-list">
                                {commands.map((command) => (
                                    <li key={command.name}>
                                        <code className="command-code">{`/${command.name}`}</code>
                                        {command.description ? (
                                            <span className="command-desc">{command.description}</span>
                                        ) : null}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
