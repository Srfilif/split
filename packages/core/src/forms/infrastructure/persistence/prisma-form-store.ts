import { randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient, Form as FormRow, FormSubmission as SubmissionRow } from '@prisma/client';

/** Configuración como JSON opaco: la validan la API y el bot con @split/contracts. */
export type FormConfigData = Record<string, unknown>;

export interface FormData {
    id: string;
    guildId: string;
    type: string;
    name: string;
    config: FormConfigData;
    createdAt: Date;
    submissions: number;
}

export interface SubmissionAnswer {
    label: string;
    value: string;
}

export interface SubmissionData {
    id: number;
    formId: string;
    guildId: string;
    userId: string | null;
    username: string | null;
    answers: SubmissionAnswer[];
    status: string | null;
    reviewedBy: string | null;
    messageId: string | null;
    channelId: string | null;
    postedAt: Date | null;
    postError: string | null;
    createdAt: Date;
}

function toForm(row: FormRow, submissions = 0): FormData {
    return {
        id: row.id,
        guildId: row.guildId,
        type: row.type,
        name: row.name,
        config: (row.config ?? {}) as FormConfigData,
        createdAt: row.createdAt,
        submissions,
    };
}

function toSubmission(row: SubmissionRow): SubmissionData {
    return {
        id: row.id,
        formId: row.formId,
        guildId: row.guildId,
        userId: row.userId,
        username: row.username,
        answers: Array.isArray(row.answers) ? (row.answers as unknown as SubmissionAnswer[]) : [],
        status: row.status,
        reviewedBy: row.reviewedBy,
        messageId: row.messageId,
        channelId: row.channelId,
        postedAt: row.postedAt,
        postError: row.postError,
        createdAt: row.createdAt,
    };
}

/** Identificador público corto y no adivinable (9 bytes -> 12 caracteres base64url). */
export function newFormId(): string {
    return randomBytes(9).toString('base64url');
}

export class PrismaFormStore {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async list(guildId: string): Promise<FormData[]> {
        const [rows, counts] = await Promise.all([
            this.prisma.form.findMany({ where: { guildId }, orderBy: { createdAt: 'asc' } }),
            this.prisma.formSubmission.groupBy({ by: ['formId'], where: { guildId }, _count: { _all: true } }),
        ]);
        const byForm = new Map(counts.map((row) => [row.formId, row._count._all]));
        return rows.map((row) => toForm(row, byForm.get(row.id) ?? 0));
    }

    public count(guildId: string): Promise<number> {
        return this.prisma.form.count({ where: { guildId } });
    }

    public async get(guildId: string, id: string): Promise<FormData | null> {
        const row = await this.prisma.form.findFirst({ where: { id, guildId } });
        if (!row) return null;
        return toForm(row, await this.prisma.formSubmission.count({ where: { formId: id } }));
    }

    /** Lectura por id público (sin servidor). */
    public async getPublic(id: string): Promise<FormData | null> {
        const row = await this.prisma.form.findUnique({ where: { id } });
        if (!row) return null;
        return toForm(row, await this.prisma.formSubmission.count({ where: { formId: id } }));
    }

    public async create(guildId: string, type: string, name: string, config: FormConfigData): Promise<FormData> {
        const row = await this.prisma.form.create({
            data: { id: newFormId(), guildId, type, name, config: config as Prisma.InputJsonValue },
        });
        return toForm(row);
    }

    public async update(
        guildId: string,
        id: string,
        data: { name: string; config: FormConfigData },
    ): Promise<FormData | null> {
        const result = await this.prisma.form.updateMany({
            where: { id, guildId },
            data: { name: data.name, config: data.config as Prisma.InputJsonValue },
        });
        return result.count === 0 ? null : this.get(guildId, id);
    }

    public async remove(guildId: string, id: string): Promise<boolean> {
        const result = await this.prisma.form.deleteMany({ where: { id, guildId } });
        return result.count > 0;
    }

    // ── Envíos ───────────────────────────────────

    public async createSubmission(input: {
        formId: string;
        guildId: string;
        userId: string | null;
        username: string | null;
        answers: SubmissionAnswer[];
        status: string | null;
    }): Promise<SubmissionData> {
        const row = await this.prisma.formSubmission.create({
            data: { ...input, answers: input.answers as unknown as Prisma.InputJsonValue },
        });
        return toSubmission(row);
    }

    /** Envíos de un usuario en un formulario (para "un envío por usuario" y la espera entre envíos). */
    public async lastByUser(formId: string, userId: string): Promise<{ count: number; lastAt: Date } | null> {
        const [count, last] = await Promise.all([
            this.prisma.formSubmission.count({ where: { formId, userId } }),
            this.prisma.formSubmission.findFirst({ where: { formId, userId }, orderBy: { createdAt: 'desc' } }),
        ]);
        return last ? { count, lastAt: last.createdAt } : null;
    }

    public async listSubmissions(
        guildId: string,
        formId: string,
        take: number,
        skip: number,
    ): Promise<{ rows: SubmissionData[]; total: number }> {
        const [rows, total] = await Promise.all([
            this.prisma.formSubmission.findMany({
                where: { guildId, formId },
                orderBy: { createdAt: 'desc' },
                take,
                skip,
            }),
            this.prisma.formSubmission.count({ where: { guildId, formId } }),
        ]);
        return { rows: rows.map(toSubmission), total };
    }

    public async getSubmission(id: number): Promise<SubmissionData | null> {
        const row = await this.prisma.formSubmission.findUnique({ where: { id } });
        return row ? toSubmission(row) : null;
    }

    public async removeSubmission(guildId: string, formId: string, id: number): Promise<boolean> {
        const result = await this.prisma.formSubmission.deleteMany({ where: { id, guildId, formId } });
        return result.count > 0;
    }

    // ── Publicación en Discord (la hace el bot) ──

    public async listPendingPosts(): Promise<
        Array<SubmissionData & { formType: string; formName: string; formConfig: FormConfigData }>
    > {
        const rows = await this.prisma.formSubmission.findMany({
            where: { postedAt: null, postError: null },
            orderBy: { createdAt: 'asc' },
            take: 20,
            include: { form: true },
        });
        return rows.map((row) => ({
            ...toSubmission(row),
            formType: row.form.type,
            formName: row.form.name,
            formConfig: (row.form.config ?? {}) as FormConfigData,
        }));
    }

    public async markPosted(id: number, channelId: string, messageId: string): Promise<void> {
        await this.prisma.formSubmission.update({
            where: { id },
            data: { channelId, messageId, postedAt: new Date(), postError: null },
        });
    }

    public async markPostError(id: number, error: string): Promise<void> {
        await this.prisma.formSubmission.update({ where: { id }, data: { postError: error.slice(0, 300) } });
    }

    /** Resolución de una apelación; solo cambia si seguía pendiente (evita doble resolución). */
    public async resolveAppeal(id: number, status: 'APPROVED' | 'REJECTED', reviewerId: string): Promise<boolean> {
        const result = await this.prisma.formSubmission.updateMany({
            where: { id, status: 'PENDING' },
            data: { status, reviewedBy: reviewerId },
        });
        return result.count > 0;
    }
}
