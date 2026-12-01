'use client';

import { useCallback, useEffect, useState } from 'react';

export interface SessionUser {
    id: string;
    username: string;
    avatar: string | null;
    globalName: string | null;
}

export type SessionState = { status: 'loading' } | { status: 'out' } | { status: 'in'; user: SessionUser };

function isSessionUser(value: unknown): value is SessionUser {
    const user = value as Partial<SessionUser> | null;
    return typeof user?.id === 'string' && typeof user.username === 'string';
}

/** Avatar de Discord (o el predeterminado si no tiene). */
export function avatarUrl(user: SessionUser, size = 64): string {
    if (!user.avatar) return `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.id) % 6n)}.png`;
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=${size}`;
}

/**
 * ¿Hay sesión en el dashboard? Pregunta a la API con las cookies del navegador.
 * Funciona entre subdominios del mismo sitio (la cookie es SameSite=Lax) si la API permite el origen de la landing en CORS.
 */
export function useSession(api: string): { state: SessionState; logout: () => Promise<void> } {
    const [state, setState] = useState<SessionState>({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        fetch(`${api}/auth/me`, { credentials: 'include' })
            .then(async (res) => {
                if (!res.ok) return null;
                const body = (await res.json()) as { user?: unknown };
                return isSessionUser(body.user) ? body.user : null;
            })
            .catch(() => null)
            .then((user) => {
                if (!cancelled) setState(user ? { status: 'in', user } : { status: 'out' });
            });
        return () => {
            cancelled = true;
        };
    }, [api]);

    const logout = useCallback(async () => {
        await fetch(`${api}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => undefined);
        setState({ status: 'out' });
    }, [api]);

    return { state, logout };
}
