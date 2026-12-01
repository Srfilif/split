'use client';

import { useMemo, useState } from 'react';
import type { PublicCommands } from '@split/contracts';

function label(key: string): string {
    return key.charAt(0).toUpperCase() + key.slice(1);
}

export function CommandsSection(props: { commands: PublicCommands }): React.JSX.Element {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const needle = query.trim().toLowerCase();
    const names = Object.keys(props.commands.categories);

    const rows = useMemo(() => {
        return Object.entries(props.commands.categories)
            .filter(([name]) => category === null || name === category)
            .flatMap(([name, commands]) => commands.map((command) => ({ ...command, category: name })))
            .filter(
                (command) =>
                    needle === '' ||
                    command.name.toLowerCase().includes(needle) ||
                    command.description.toLowerCase().includes(needle),
            );
    }, [props.commands, needle, category]);

    return (
        <section id="comandos" className="section">
            <div className="container">
                <p className="eyebrow">Comandos</p>
                <h2 className="section-title">Todo a un slash de distancia.</h2>
                <div className="cmd-tools">
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Buscar comando… (p. ej. ban, daily)"
                        aria-label="Buscar comando"
                        className="search-input"
                    />
                    <div className="chips" role="tablist" aria-label="Categorías">
                        <button type="button" className={category === null ? 'chip is-active' : 'chip'} onClick={() => setCategory(null)}>
                            Todas
                        </button>
                        {names.map((name) => (
                            <button
                                key={name}
                                type="button"
                                className={category === name ? 'chip is-active' : 'chip'}
                                onClick={() => setCategory(name)}
                            >
                                {label(name)}
                            </button>
                        ))}
                    </div>
                </div>
                {rows.length === 0 ? (
                    <p className="empty-note">
                        {names.length === 0 ? 'Los comandos aparecerán aquí cuando la API esté disponible.' : 'Sin resultados para esta búsqueda.'}
                    </p>
                ) : (
                    <ul className="cmd-list">
                        {rows.map((command) => (
                            <li key={`${command.category}-${command.name}`}>
                                <code>{`/${command.name}`}</code>
                                <span>{command.description}</span>
                                <em>{label(command.category)}</em>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
