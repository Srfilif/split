/**
 * Reporte de errores a Sentry. Sin SENTRY_DSN es un no-op (el error solo va al Logger).
 */
import * as Sentry from '@sentry/node';

let enabled = false;

export function initErrorReporter(): void {
    const dsn = process.env.SENTRY_DSN;
    if (!dsn || enabled) return;
    Sentry.init({
        dsn,
        environment: process.env.NODE_ENV ?? 'development',
        release: process.env.APP_VERSION,
        tracesSampleRate: 0,
    });
    enabled = true;
}

export function captureError(error: unknown, context: Record<string, unknown> = {}): void {
    if (!enabled) return;
    Sentry.withScope((scope) => {
        scope.setContext('bot', context);
        Sentry.captureException(error);
    });
}

export async function flushErrorReporter(timeoutMs = 2000): Promise<void> {
    if (enabled) await Sentry.flush(timeoutMs);
}
