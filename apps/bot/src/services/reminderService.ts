/**
 * Fachada de recordatorios: casos de uso en @split/core; planificación y entrega en Discord aquí.
 * El reclamo atómico en BD evita entregas dobles si hay varios shards.
 */
import { createRemindersModule } from '@split/core';
import type { ReminderData } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

const SWEEP_INTERVAL_MS = 30_000;

/** Subconjunto del cliente de Discord que necesita la entrega (facilita los tests). */
export interface ReminderDelivery {
    users: { fetch(id: string): Promise<{ send(payload: unknown): Promise<unknown> }> };
    channels: {
        fetch(id: string): Promise<{ isTextBased(): boolean; send?(payload: unknown): Promise<unknown> } | null>;
    };
}

let mod: ReturnType<typeof createRemindersModule> | null = null;

function ctx() {
    if (!mod) mod = createRemindersModule({ prisma: db.getPrisma() });
    return mod;
}

class ReminderService {
    private timer: NodeJS.Timeout | null = null;

    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createRemindersModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    start(client: ReminderDelivery) {
        if (this.timer) return;
        const tick = () => this.sweep(client).catch((err) => Logger.error(`[Reminders] ${(err as Error).message}`));
        void tick();
        this.timer = setInterval(tick, SWEEP_INTERVAL_MS);
        this.timer.unref();
        Logger.info(`[Reminders] Sweep programado (cada ${SWEEP_INTERVAL_MS / 1000}s)`);
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    /** Reclama los vencidos y los entrega. Devuelve cuántos se entregaron. */
    async sweep(client: ReminderDelivery): Promise<number> {
        const due = await ctx().claimDue.execute({});
        let delivered = 0;
        for (const reminder of due) {
            if (await this.deliver(client, reminder)) delivered++;
        }
        return delivered;
    }

    private async deliver(client: ReminderDelivery, reminder: ReminderData): Promise<boolean> {
        const text = `⏰ <@${reminder.userId}> recordatorio: ${reminder.message}`;
        const payload = { content: text, allowedMentions: { parse: [] as string[], users: [reminder.userId] } };
        try {
            const user = await client.users.fetch(reminder.userId);
            await user.send(payload);
            return true;
        } catch {
            // DM cerrados: se avisa en el canal donde se creó.
        }
        try {
            const channel = await client.channels.fetch(reminder.channelId);
            if (channel?.isTextBased() && channel.send) {
                await channel.send(payload);
                return true;
            }
        } catch (err) {
            Logger.warn(`[Reminders] No se pudo entregar #${reminder.id}: ${(err as Error).message}`);
        }
        return false;
    }
}

export default new ReminderService();
