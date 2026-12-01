'use client';

import { useEffect, useMemo, useState } from 'react';
import { cleanDescription, subUsage, usageOf } from '../lib/commands';
import type { CommandInfo, CommandOption } from '../lib/commands';
import { format } from '../lib/i18n';
import type { Dictionary } from '../lib/i18n';

type Labels = Dictionary['commandsPage'];

function OptionRow(props: { option: CommandOption; labels: Labels }): React.JSX.Element {
    const { option, labels } = props;
    const typeLabel = (labels.types as Record<string, string>)[option.type] ?? option.type;
    return (
        <li className="arg">
            <div className="arg__head">
                <code>{option.name}</code>
                <span className="arg__type">{typeLabel}</span>
                <span className={option.required ? 'arg__req is-required' : 'arg__req'}>{option.required ? labels.required : labels.optional}</span>
            </div>
            <p>{cleanDescription(option.description)}</p>
            {option.choices ? (
                <p className="arg__meta">
                    {labels.choices}: {option.choices.map((choice) => choice.name).join(' · ')}
                </p>
            ) : null}
            {option.min !== undefined || option.max !== undefined ? (
                <p className="arg__meta">
                    {labels.range}: {option.min ?? '…'} – {option.max ?? '…'}
                </p>
            ) : null}
        </li>
    );
}

function Arguments(props: { options: CommandOption[]; labels: Labels }): React.JSX.Element {
    if (props.options.length === 0) return <p className="muted">{props.labels.noArguments}</p>;
    return (
        <ul className="args">
            {props.options.map((option) => (
                <OptionRow key={option.name} option={option} labels={props.labels} />
            ))}
        </ul>
    );
}

function CommandCard(props: { command: CommandInfo; labels: Labels; categoryLabel: string; open: boolean; onToggle: () => void }): React.JSX.Element {
    const { command, labels } = props;
    const [copied, setCopied] = useState(false);
    const usage = usageOf(command);
    const panelId = `cmd-${command.name}-panel`;

    return (
        <li id={command.name} className={props.open ? 'cmd is-open' : 'cmd'}>
            <button type="button" className="cmd__head" aria-expanded={props.open} aria-controls={panelId} onClick={props.onToggle}>
                <span className="cmd__main">
                    <code className="cmd__usage">{usage}</code>
                    <span className="cmd__desc">{cleanDescription(command.description)}</span>
                </span>
                <span className="cmd__meta">
                    <span className="badge">{props.categoryLabel}</span>
                    <span className="cmd__chevron" aria-hidden />
                </span>
            </button>
            {props.open ? (
                <div className="cmd__body" id={panelId}>
                    <div className="cmd__actions">
                        <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                                void navigator.clipboard?.writeText(usage).then(() => {
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 1500);
                                });
                            }}
                        >
                            {copied ? labels.copied : labels.copy}
                        </button>
                    </div>
                    {command.permissions.length > 0 ? (
                        <p className="cmd__perms">
                            <strong>{labels.permissions}:</strong> {command.permissions.join(', ')}
                        </p>
                    ) : null}
                    {command.subcommands.length === 0 ? <h3 className="cmd__h">{labels.arguments}</h3> : null}
                    {command.subcommands.length === 0 ? <Arguments options={command.options} labels={labels} /> : null}
                    {command.subcommands.length > 0 ? <h3 className="cmd__h">{labels.subcommands}</h3> : null}
                    {command.subcommands.map((sub) => (
                        <div key={sub.name} className="sub">
                            <code className="sub__usage">{subUsage(command, sub)}</code>
                            <p>{cleanDescription(sub.description)}</p>
                            {sub.options.length > 0 ? <Arguments options={sub.options} labels={labels} /> : null}
                        </div>
                    ))}
                </div>
            ) : null}
        </li>
    );
}

/** Explorador: búsqueda por nombre o descripción, filtro por categoría y detalle de argumentos por comando. */
export function CommandsExplorer(props: { commands: CommandInfo[]; categories: readonly string[]; labels: Labels }): React.JSX.Element {
    const { labels } = props;
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<string>('all');
    const [openName, setOpenName] = useState<string | null>(null);

    // Enlace directo: /commands/#ban abre ese comando.
    useEffect(() => {
        const hash = window.location.hash.replace('#', '');
        if (hash && props.commands.some((command) => command.name === hash)) {
            setOpenName(hash);
            requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: 'center' }));
        }
    }, [props.commands]);

    const categoryLabel = (name: string): string => (labels.categories as Record<string, string>)[name] ?? name;

    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase().replace(/^\//, '');
        return props.commands.filter((command) => {
            if (category !== 'all' && command.category !== category) return false;
            if (needle === '') return true;
            return (
                command.name.toLowerCase().includes(needle) ||
                cleanDescription(command.description).toLowerCase().includes(needle) ||
                command.subcommands.some((sub) => sub.name.toLowerCase().includes(needle))
            );
        });
    }, [props.commands, query, category]);

    return (
        <div className="explorer">
            <div className="explorer__tools">
                <label className="search">
                    <span className="sr-only">{labels.searchLabel}</span>
                    <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={labels.searchPlaceholder} />
                </label>
                <div className="chips" role="group" aria-label={labels.title}>
                    <button type="button" className={category === 'all' ? 'chip is-active' : 'chip'} aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
                        {labels.all}
                    </button>
                    {props.categories.map((name) => (
                        <button key={name} type="button" className={category === name ? 'chip is-active' : 'chip'} aria-pressed={category === name} onClick={() => setCategory(name)}>
                            {categoryLabel(name)}
                        </button>
                    ))}
                </div>
            </div>
            <p className="explorer__count" role="status">
                {filtered.length === 1 ? labels.resultsOne : format(labels.results, { count: filtered.length })}
            </p>
            {filtered.length === 0 ? (
                <p className="muted">{labels.noResults}</p>
            ) : (
                <ul className="cmd-list">
                    {filtered.map((command) => (
                        <CommandCard
                            key={command.name}
                            command={command}
                            labels={labels}
                            categoryLabel={categoryLabel(command.category)}
                            open={openName === command.name}
                            onToggle={() => setOpenName(openName === command.name ? null : command.name)}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}
