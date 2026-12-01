'use client';

import { useEffect, useRef, useState } from 'react';
import type { Dictionary } from '../lib/i18n';
import { avatarUrl, useSession } from './useSession';
import type { SessionState } from './useSession';

interface Props {
    labels: Dictionary['header'];
    api: string;
    dashboard: string;
    inviteUrl: string | null;
}

/** Conecta la sesión real (cookie del dashboard) con la vista. */
export function SessionMenu(props: Props): React.JSX.Element {
    const { state, logout } = useSession(props.api);
    return <SessionActions {...props} state={state} onLogout={logout} />;
}

/**
 * Acciones de la cabecera según la sesión del dashboard:
 * sin sesión → Iniciar sesión + Añadir bot; con sesión → Gestionar + Añadir bot + perfil con avatar.
 */
export function SessionActions(props: Props & { state: SessionState; onLogout: () => Promise<void> }): React.JSX.Element {
    const { state } = props;
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent | KeyboardEvent): void => {
            if (event instanceof KeyboardEvent) {
                if (event.key === 'Escape') setOpen(false);
            } else if (!root.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', close);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', close);
        };
    }, [open]);

    const addBot = props.inviteUrl ? (
        <a className="btn btn-primary btn-sm" href={props.inviteUrl} target="_blank" rel="noreferrer">
            {props.labels.addBot}
        </a>
    ) : null;

    if (state.status === 'in') {
        const name = state.user.globalName ?? state.user.username;
        return (
            <div className="session" ref={root}>
                <a className="btn btn-ghost btn-sm" href={`${props.dashboard}/guilds`}>
                    {props.labels.manage}
                </a>
                {addBot}
                <button type="button" className="avatar-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`${props.labels.account}: ${name}`} onClick={() => setOpen(!open)}>
                    <img src={avatarUrl(state.user)} alt="" width={32} height={32} />
                </button>
                {open ? (
                    <div className="menu" role="menu">
                        <p className="menu__name">{name}</p>
                        <a role="menuitem" href={`${props.dashboard}/guilds`}>
                            {props.labels.myServers}
                        </a>
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                void props.onLogout();
                            }}
                        >
                            {props.labels.logout}
                        </button>
                    </div>
                ) : null}
            </div>
        );
    }

    return (
        <div className="session">
            {state.status === 'out' ? (
                <a className="btn btn-ghost btn-sm" href={`${props.api}/auth/login?returnTo=${encodeURIComponent('/guilds')}`}>
                    {props.labels.login}
                </a>
            ) : (
                <span className="btn btn-ghost btn-sm is-skeleton" aria-hidden>
                    {props.labels.login}
                </span>
            )}
            {addBot}
        </div>
    );
}
