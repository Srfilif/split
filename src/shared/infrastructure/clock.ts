/**
 * Reloj del sistema. En tests se sustituye por uno falso.
 */
import type { IClock } from '../application/ports.js';

export class SystemClock implements IClock {
    public now(): Date {
        return new Date();
    }
}
