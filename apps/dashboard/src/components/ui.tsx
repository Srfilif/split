import { useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError } from '../api/client';

export function Page(props: { children: ReactNode; wide?: boolean }): React.JSX.Element {
    return (
        <div className={`mx-auto w-full px-4 py-6 sm:px-8 ${props.wide === true ? 'max-w-6xl' : 'max-w-4xl'}`}>
            {props.children}
        </div>
    );
}

export function Card(props: { children: ReactNode; className?: string }): React.JSX.Element {
    return <div className={`card ${props.className ?? ''}`}>{props.children}</div>;
}

export function PageTitle(props: { title: string; subtitle?: string; actions?: ReactNode }): React.JSX.Element {
    return (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-white">{props.title}</h1>
                {props.subtitle ? <p className="mt-1 text-sm text-muted">{props.subtitle}</p> : null}
            </div>
            {props.actions}
        </div>
    );
}

export function Spinner(props: { label?: string }): React.JSX.Element {
    return (
        <div className="flex items-center gap-3 p-8 text-muted" role="status">
            <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand" />
            <span>{props.label ?? 'Cargando…'}</span>
        </div>
    );
}

export function ErrorBox(props: { error: unknown; retry?: () => void }): React.JSX.Element {
    const message = props.error instanceof ApiError ? props.error.message : 'Algo salió mal';
    const details =
        props.error instanceof ApiError && Array.isArray(props.error.details as { path?: string }[])
            ? (props.error.details as Array<{ path?: string; message?: string }>)
            : [];
    return (
        <div className="rounded-xl border border-red/40 bg-red/10 p-4" role="alert">
            <p className="font-semibold text-red">{message}</p>
            {details.length > 0 ? (
                <ul className="mt-2 list-inside list-disc text-sm text-red/90">
                    {details.map((issue, index) => (
                        <li key={index}>
                            {issue.path ? `${issue.path}: ` : ''}
                            {issue.message ?? ''}
                        </li>
                    ))}
                </ul>
            ) : null}
            {props.retry ? (
                <button type="button" onClick={props.retry} className="btn btn-ghost btn-sm mt-3">
                    Reintentar
                </button>
            ) : null}
        </div>
    );
}

export function Field(props: { label: string; help?: string; children: ReactNode }): React.JSX.Element {
    return (
        <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-zinc-100">{props.label}</span>
            {props.children}
            {props.help ? <span className="mt-1.5 block text-xs text-muted">{props.help}</span> : null}
        </label>
    );
}

export function Switch(props: {
    checked: boolean;
    onChange: (value: boolean) => void;
    label: string;
}): React.JSX.Element {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={props.checked}
            aria-label={props.label}
            onClick={() => props.onChange(!props.checked)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${props.checked ? 'bg-brand' : 'bg-line'}`}
        >
            <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${props.checked ? 'left-[22px]' : 'left-0.5'}`}
            />
        </button>
    );
}

/** Tarjeta de sección plegable: en editores largos permite ver solo lo que se está tocando. */
export function Section(props: {
    title: string;
    help?: string;
    children: ReactNode;
    defaultOpen?: boolean;
}): React.JSX.Element {
    const [open, setOpen] = useState(props.defaultOpen !== false);
    return (
        <section className="card !p-0">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="flex w-full items-start justify-between gap-4 rounded-xl p-5 text-left"
            >
                <span>
                    <span className="block font-semibold text-white">{props.title}</span>
                    {props.help ? <span className="mt-0.5 block text-sm text-muted">{props.help}</span> : null}
                </span>
                <span
                    aria-hidden
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rotate-45 border-b-2 border-r-2 border-muted transition-transform ${open ? '-rotate-[135deg] translate-y-1' : ''}`}
                />
            </button>
            {open ? <div className="space-y-5 border-t border-line/50 p-5">{props.children}</div> : null}
        </section>
    );
}

export function ToggleRow(props: {
    label: string;
    help: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}): React.JSX.Element {
    return (
        <div className="flex items-center justify-between gap-4">
            <div>
                <p className="text-sm font-medium text-white">{props.label}</p>
                <p className="text-xs text-muted">{props.help}</p>
            </div>
            <Switch checked={props.checked} onChange={props.onChange} label={props.label} />
        </div>
    );
}

export function Badge(props: { tone: 'on' | 'off'; children: ReactNode }): React.JSX.Element {
    return (
        <span className={`badge ${props.tone === 'on' ? 'bg-green/15 text-green' : 'bg-raised text-muted'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${props.tone === 'on' ? 'bg-green' : 'bg-muted'}`} />
            {props.children}
        </span>
    );
}

export function GuildAvatar(props: { name: string; src: string | null; size?: 'sm' | 'lg' }): React.JSX.Element {
    const box = props.size === 'lg' ? 'h-14 w-14 text-xl' : 'h-9 w-9 text-sm';
    return props.src ? (
        <img src={props.src} alt="" className={`${box} shrink-0 rounded-xl`} />
    ) : (
        <span className={`${box} flex shrink-0 items-center justify-center rounded-xl bg-raised font-bold text-white`}>
            {props.name.slice(0, 1).toUpperCase()}
        </span>
    );
}

export function PrimaryButton(props: {
    children: ReactNode;
    disabled?: boolean;
    type?: 'button' | 'submit';
    onClick?: () => void;
}): React.JSX.Element {
    return (
        <button
            type={props.type ?? 'button'}
            disabled={props.disabled === true}
            onClick={props.onClick}
            className="btn btn-primary"
        >
            {props.children}
        </button>
    );
}

export function GhostButton(props: {
    children: ReactNode;
    onClick?: () => void;
    type?: 'button' | 'submit';
}): React.JSX.Element {
    return (
        <button type={props.type ?? 'button'} onClick={props.onClick} className="btn btn-ghost">
            {props.children}
        </button>
    );
}
