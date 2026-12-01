export interface ReminderData {
    id: number;
    userId: string;
    guildId: string | null;
    channelId: string;
    message: string;
    dueAt: Date;
}

export interface NewReminder {
    userId: string;
    guildId: string | null;
    channelId: string;
    message: string;
    dueAt: Date;
}

export interface ReminderRepository {
    create(data: NewReminder): Promise<ReminderData>;
    countPending(userId: string): Promise<number>;
    listPending(userId: string): Promise<ReminderData[]>;
    /** Borra un recordatorio pendiente del usuario. false si no existe o no es suyo. */
    cancel(userId: string, reminderId: number): Promise<boolean>;
    /**
     * Reclama de forma atómica hasta `limit` recordatorios vencidos: cada uno se marca como
     * entregado y solo lo recibe quien lo reclama (seguro con varios shards/procesos).
     */
    claimDue(now: Date, limit: number): Promise<ReminderData[]>;
}
