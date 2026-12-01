import type { ReactNode } from 'react';
import { ApiError } from '../api/client';

export function Page(props: { children: ReactNode; wide?: boolean }): React.JSX.Element {
    return (
        <div className={`mx-auto w-full p-4 sm:p-6 ${props.wide === true ? 'max-w-6xl' : 'max-w-4xl'}`}>
            {props.children}
        </div>
    );
}

export function Card(props: { children: ReactNode; className?: string }): React.JSX.Element {
    return (
        <div className={`rounded-xl border border-line bg-elevated p-4 sm:p-6 ${props.className ?? ''}`}>
            {props.children}
        </div>
    );
}

export function PageTitle(props: { title: string; subtitle?: string }): React.JSX.Element {
    return (
        <div className="mb-6">
            <h1 className="text-2xl font-bold text-white">{props.title}</h1>
            {props.subtitle ? <p className="mt-1 text-sm text-muted">{props.subtitle}</p> : null}
        </div>
    );
}

export function Spinner(props: { label?: string }): React.JSX.Element {
    return (
        <div className="flex items-center gap-3 p-8 text-muted" role="status">
            <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-line border-t-blurple" />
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
                <button
                    type="button"
                    onClick={props.retry}
                    className="mt-3 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface"
                >
                    Reintentar
                </button>
            ) : null}
        </div>
    );
}

export function Field(props: { label: string; help?: string; children: ReactNode }): React.JSX.Element {
    return (
        <label className="block">
            <span className="mb-1 block text-sm font-medium text-zinc-200">{props.label}</span>
            {props.children}
            {props.help ? <span className="mt-1 block text-xs text-muted">{props.help}</span> : null}
        </label>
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
            className="rounded-lg bg-blurple px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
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
        <button
            type={props.type ?? 'button'}
            onClick={props.onClick}
            className="rounded-lg border border-line px-4 py-2 text-sm hover:bg-surface"
        >
            {props.children}
        </button>
    );
}
