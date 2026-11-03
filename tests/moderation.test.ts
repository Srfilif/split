// Sin logs a archivo durante los tests
process.env.LOG_TO_FILE = 'false';

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ILogger, IClock } from '../src/shared/application/ports.js';
import { InvariantViolationError } from '../src/shared/domain/errors.js';
import type { GuildId, UserId } from '../src/shared/domain/types.js';
import { CaseNumber } from '../src/modules/moderation/domain/case-number.js';
import { Reason } from '../src/modules/moderation/domain/reason.js';
import { ModerationCase } from '../src/modules/moderation/domain/moderation-case.js';
import type { NewModerationCaseProps } from '../src/modules/moderation/domain/moderation-case.js';
import { Warning } from '../src/modules/moderation/domain/warning.js';
import { ModerationConfig } from '../src/modules/moderation/domain/moderation-config.js';
import { TempBan } from '../src/modules/moderation/domain/temp-ban.js';
import type { NewTempBanProps } from '../src/modules/moderation/domain/temp-ban.js';
import type { ModerationAction } from '../src/modules/moderation/domain/case-kinds.js';
import type {
    CaseWithWarning,
    ModerationCaseRepository,
    ModerationConfigRepository,
    ModerationGateway,
    TempBanRepository,
    UnbanResult,
    WarningRepository,
} from '../src/modules/moderation/domain/ports.js';
import { WarnUserUseCase } from '../src/modules/moderation/application/warn-user.js';
import {
    ClearWarningsUseCase,
    RemoveWarningUseCase,
    WarningFinder,
} from '../src/modules/moderation/application/warnings.js';
import { RecordCaseUseCase } from '../src/modules/moderation/application/record-case.js';
import {
    ModerationCaseFinder,
    ModerationConfigFinder,
} from '../src/modules/moderation/application/moderation-queries.js';
import { UpdateModerationConfigUseCase } from '../src/modules/moderation/application/moderation-config.js';
import {
    CancelTempBanUseCase,
    ProcessExpiredTempBansUseCase,
    ScheduleTempBanUseCase,
} from '../src/modules/moderation/application/temp-ban.js';
import {
    caseToLegacyDto,
    modStatsToLegacyDto,
    warningToLegacyDto,
} from '../src/modules/moderation/application/dtos.js';

// ─────────────────────────────────────────
// Dobles en memoria
// ─────────────────────────────────────────

class InMemoryStore {
    public cases: ModerationCase[] = [];
    public warnings: Warning[] = [];
    public tempBans: TempBan[] = [];
    public config: ModerationConfig | null = null;
    public caseSeq = 1;
    public warningSeq = 1;
    public tempBanSeq = 1;
}

class FakeLogger implements ILogger {
    public messages: string[] = [];
    public debug(message: string): void {
        this.messages.push(`DEBUG ${message}`);
    }
    public info(message: string): void {
        this.messages.push(`INFO ${message}`);
    }
    public warn(message: string): void {
        this.messages.push(`WARN ${message}`);
    }
    public error(message: string): void {
        this.messages.push(`ERROR ${message}`);
    }
}

class FakeClock implements IClock {
    public current: Date;
    public constructor(current: Date) {
        this.current = current;
    }
    public now(): Date {
        return this.current;
    }
}

class FakeCaseRepo implements ModerationCaseRepository {
    private readonly store: InMemoryStore;
    public constructor(store: InMemoryStore) {
        this.store = store;
    }
    public async create(input: NewModerationCaseProps): Promise<ModerationCase> {
        const numbers = this.store.cases.filter((c) => c.guildId === input.guildId).map((c) => c.caseNumber.value);
        const entity = ModerationCase.reconstitute(this.store.caseSeq++, {
            ...input,
            caseNumber: CaseNumber.create(Math.max(0, ...numbers) + 1),
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.store.cases.push(entity);
        return entity;
    }
    public async findByNumber(guildId: GuildId, caseNumber: number): Promise<CaseWithWarning | null> {
        const found = this.store.cases.find((c) => c.guildId === guildId && c.caseNumber.value === caseNumber);
        if (!found) return null;
        const warning = this.store.warnings.find((w) => w.caseId === found.id) ?? null;
        return { case: found, warning };
    }
    public async findUserHistory(
        guildId: GuildId,
        userId: UserId,
        limit: number,
        offset: number,
    ): Promise<{ cases: CaseWithWarning[]; total: number }> {
        const all = this.store.cases
            .filter((c) => c.guildId === guildId && c.userId === userId)
            .sort(
                (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
            );
        const slice = all.slice(offset, offset + limit);
        return {
            cases: slice.map((c) => ({
                case: c,
                warning: this.store.warnings.find((w) => w.caseId === c.id) ?? null,
            })),
            total: all.length,
        };
    }
    public async countByModerator(
        guildId: GuildId,
        executorId: UserId,
    ): Promise<{ byAction: Array<{ action: ModerationAction; count: number }>; total: number }> {
        const mine = this.store.cases.filter((c) => c.guildId === guildId && c.executorId === executorId);
        const counts = new Map<ModerationAction, number>();
        for (const c of mine) counts.set(c.action, (counts.get(c.action) ?? 0) + 1);
        return {
            byAction: [...counts.entries()].map(([action, count]) => ({ action, count })),
            total: mine.length,
        };
    }
}

class FakeWarningRepo implements WarningRepository {
    private readonly store: InMemoryStore;
    public constructor(store: InMemoryStore) {
        this.store = store;
    }
    public async create(caseId: number, guildId: GuildId, userId: UserId): Promise<Warning> {
        const entity = Warning.reconstitute(this.store.warningSeq++, {
            caseId,
            guildId,
            userId,
            active: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.store.warnings.push(entity);
        return entity;
    }
    public async findActiveByUser(
        guildId: GuildId,
        userId: UserId,
    ): Promise<Array<{ warning: Warning; case: ModerationCase }>> {
        const out: Array<{ warning: Warning; case: ModerationCase }> = [];
        for (const warning of this.store.warnings) {
            if (warning.guildId !== guildId || warning.userId !== userId || !warning.isActive) continue;
            const moderated = this.store.cases.find((c) => c.id === warning.caseId);
            if (moderated) out.push({ warning, case: moderated });
        }
        return out.sort((a, b) => b.warning.createdAt.getTime() - a.warning.createdAt.getTime());
    }
    public async countActiveByUser(guildId: GuildId, userId: UserId): Promise<number> {
        return this.store.warnings.filter(
            (w) => w.guildId === guildId && w.userId === userId && w.isActive,
        ).length;
    }
    public async deactivateByCaseId(caseId: number): Promise<void> {
        const found = this.store.warnings.find((w) => w.caseId === caseId);
        if (!found) throw new Error(`Warning del caso ${caseId} no existe`);
        found.deactivate();
    }
    public async clearByUser(guildId: GuildId, userId: UserId): Promise<number> {
        let count = 0;
        for (const w of this.store.warnings) {
            if (w.guildId === guildId && w.userId === userId && w.isActive) {
                w.deactivate();
                count += 1;
            }
        }
        return count;
    }
}

class FakeConfigRepo implements ModerationConfigRepository {
    private readonly store: InMemoryStore;
    public constructor(store: InMemoryStore) {
        this.store = store;
    }
    public async getOrCreate(guildId: GuildId): Promise<ModerationConfig> {
        if (!this.store.config) {
            this.store.config = ModerationConfig.reconstitute(1, {
                guildId,
                warnLimit: 3,
                autoAction: 'TIMEOUT',
                autoDuration: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        }
        return this.store.config;
    }
    public async save(config: ModerationConfig): Promise<ModerationConfig> {
        this.store.config = config;
        return config;
    }
}

class FakeTempBanRepo implements TempBanRepository {
    private readonly store: InMemoryStore;
    public constructor(store: InMemoryStore) {
        this.store = store;
    }
    public async create(input: NewTempBanProps): Promise<TempBan> {
        const entity = TempBan.reconstitute(this.store.tempBanSeq++, {
            ...input,
            completed: false,
            createdAt: new Date(),
        });
        this.store.tempBans.push(entity);
        return entity;
    }
    public async findExpired(limit: number): Promise<TempBan[]> {
        const now = Date.now();
        return this.store.tempBans
            .filter((t) => !t.isCompleted && t.expiresAt.getTime() <= now)
            .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime())
            .slice(0, limit);
    }
    public async save(tempBan: TempBan): Promise<TempBan> {
        const idx = this.store.tempBans.findIndex((t) => t.id === tempBan.id);
        if (idx !== -1) this.store.tempBans[idx] = tempBan;
        return tempBan;
    }
    public async cancelActive(guildId: GuildId, userId: UserId): Promise<TempBan | null> {
        const found = this.store.tempBans.find(
            (t) => t.guildId === guildId && t.userId === userId && !t.isCompleted,
        );
        if (!found) return null;
        found.complete();
        return found;
    }
}

class FakeGateway implements ModerationGateway {
    public unbans: Array<{ guildId: string; userId: string }> = [];
    public notifications: Array<{ guildId: string; userId: string }> = [];
    public nextUnban: UnbanResult = 'unbanned';
    public async unban(guildId: GuildId, userId: UserId, _reason: string): Promise<UnbanResult> {
        this.unbans.push({ guildId, userId });
        return this.nextUnban;
    }
    public async notifyTempBanExpired(guildId: GuildId, userId: UserId): Promise<'sent' | 'failed'> {
        this.notifications.push({ guildId, userId });
        return 'sent';
    }
}

interface Harness {
    store: InMemoryStore;
    logger: FakeLogger;
    warnUser: WarnUserUseCase;
    removeWarning: RemoveWarningUseCase;
    clearWarnings: ClearWarningsUseCase;
    recordCase: RecordCaseUseCase;
    caseFinder: ModerationCaseFinder;
    warningFinder: WarningFinder;
    configFinder: ModerationConfigFinder;
    updateConfig: UpdateModerationConfigUseCase;
    scheduleTempBan: ScheduleTempBanUseCase;
    cancelTempBan: CancelTempBanUseCase;
    tempBanRepo: TempBanRepository;
    gateway: FakeGateway;
}

function setup(): Harness {
    const store = new InMemoryStore();
    const logger = new FakeLogger();
    const cases = new FakeCaseRepo(store);
    const warnings = new FakeWarningRepo(store);
    const configs = new FakeConfigRepo(store);
    const tempBans = new FakeTempBanRepo(store);
    const gateway = new FakeGateway();
    return {
        store,
        logger,
        warnUser: new WarnUserUseCase(cases, warnings, configs, logger),
        removeWarning: new RemoveWarningUseCase(cases, warnings, logger),
        clearWarnings: new ClearWarningsUseCase(warnings, logger),
        recordCase: new RecordCaseUseCase(cases, logger),
        caseFinder: new ModerationCaseFinder(cases),
        warningFinder: new WarningFinder(warnings),
        configFinder: new ModerationConfigFinder(configs),
        updateConfig: new UpdateModerationConfigUseCase(configs),
        scheduleTempBan: new ScheduleTempBanUseCase(tempBans),
        cancelTempBan: new CancelTempBanUseCase(tempBans),
        tempBanRepo: tempBans,
        gateway,
    };
}

const G = 'g1';
const U = 'u1';
const MOD = 'mod1';

// ─────────────────────────────────────────
// Warn + auto-acción
// ─────────────────────────────────────────

describe('WarnUserUseCase', () => {
    test('crea caso correlativo y warning activo sin auto-acción bajo el límite', async () => {
        const h = setup();
        const out = await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: 'spam', channelId: null });
        assert.equal(out.case.caseNumber.value, 1);
        assert.equal(out.case.action, 'WARN');
        assert.equal(out.warning.isActive, true);
        assert.equal(out.autoAction, null);
        assert.equal(await h.warningFinder.countActiveByUser(G, U), 1);
    });

    test('dispara la auto-acción al alcanzar el límite', async () => {
        const h = setup();
        await h.updateConfig.execute({ guildId: G, patch: { warnLimit: 2, autoAction: 'KICK' } });
        await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: '1', channelId: null });
        const out = await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: '2', channelId: null });
        assert.deepEqual(out.autoAction, { action: 'KICK', duration: null, caseNumber: 3 });
        const auto = await h.caseFinder.getCaseByNumber(G, 3);
        assert.equal(auto?.case.action, 'KICK');
        assert.equal(auto?.case.source, 'SYSTEM');
    });

    test('la razón vacía usa el valor por defecto', async () => {
        const h = setup();
        const out = await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: '   ', channelId: null });
        assert.equal(out.case.reason.value, 'Sin razón especificada');
    });
});

// ─────────────────────────────────────────
// Warnings: quitar, limpiar, consultar
// ─────────────────────────────────────────

describe('RemoveWarningUseCase', () => {
    test('desactiva el warning y devuelve el caso', async () => {
        const h = setup();
        await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: 'x', channelId: null });
        const out = await h.removeWarning.execute({ guildId: G, caseNumber: 1 });
        assert.equal(out.success, true);
        assert.equal(await h.warningFinder.countActiveByUser(G, U), 0);
    });

    test('not_found / not_warn / already_inactive', async () => {
        const h = setup();
        const missing = await h.removeWarning.execute({ guildId: G, caseNumber: 99 });
        assert.deepEqual(missing, { success: false, reason: 'not_found' });

        await h.recordCase.kick({ guildId: G, userId: U, executorId: MOD, reason: 'kick', channelId: null });
        const notWarn = await h.removeWarning.execute({ guildId: G, caseNumber: 1 });
        assert.deepEqual(notWarn, { success: false, reason: 'not_warn' });

        await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: 'x', channelId: null });
        await h.removeWarning.execute({ guildId: G, caseNumber: 2 });
        const twice = await h.removeWarning.execute({ guildId: G, caseNumber: 2 });
        assert.deepEqual(twice, { success: false, reason: 'already_inactive' });
    });
});

describe('ClearWarningsUseCase', () => {
    test('limpia todos y devuelve el conteo', async () => {
        const h = setup();
        await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: '1', channelId: null });
        await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: '2', channelId: null });
        assert.equal(await h.clearWarnings.execute({ guildId: G, userId: U }), 2);
        assert.equal(await h.warningFinder.countActiveByUser(G, U), 0);
    });
});

// ─────────────────────────────────────────
// Registro de casos por acción
// ─────────────────────────────────────────

describe('RecordCaseUseCase', () => {
    test('tempban guarda flags y expiración en metadata', async () => {
        const h = setup();
        const expiresAt = new Date('2026-12-01T00:00:00.000Z');
        const c = await h.recordCase.tempban({
            guildId: G, userId: U, executorId: MOD, reason: 'troll', channelId: null,
            durationSeconds: 3600, expiresAt,
        });
        assert.equal(c.action, 'BAN');
        assert.deepEqual(c.metadata, {
            deleteMessageDays: 0,
            tempban: true,
            durationSeconds: 3600,
            expiresAt: '2026-12-01T00:00:00.000Z',
        });
    });

    test('purge se registra sobre el propio moderador', async () => {
        const h = setup();
        const c = await h.recordCase.purge({ guildId: G, executorId: MOD, channelId: 'c1', count: 25 });
        assert.equal(c.action, 'PURGE');
        assert.equal(c.userId, 'mod1');
        assert.equal(c.reason.value, 'Purga de 25 mensajes');
        assert.deepEqual(c.metadata, { count: 25, targetChannelId: 'c1' });
    });

    test('ban usa 0 días de borrado por defecto', async () => {
        const h = setup();
        const c = await h.recordCase.ban({ guildId: G, userId: U, executorId: MOD, reason: 'x', channelId: null });
        assert.deepEqual(c.metadata, { deleteMessageDays: 0 });
    });
});

// ─────────────────────────────────────────
// Configuración e invariantes
// ─────────────────────────────────────────

describe('UpdateModerationConfigUseCase', () => {
    test('aplica cambios válidos sobre los defaults', async () => {
        const h = setup();
        const before = await h.configFinder.get(G);
        assert.equal(before.warnLimit, 3);
        assert.equal(before.autoAction, 'TIMEOUT');
        const after = await h.updateConfig.execute({ guildId: G, patch: { warnLimit: 5, autoDuration: 3600 } });
        assert.equal(after.warnLimit, 5);
        assert.equal(after.autoDuration, 3600);
    });

    test('rechaza valores fuera de rango', async () => {
        const h = setup();
        await assert.rejects(
            h.updateConfig.execute({ guildId: G, patch: { warnLimit: 99 } }),
            (err: unknown) => err instanceof InvariantViolationError,
        );
        await assert.rejects(
            h.updateConfig.execute({ guildId: G, patch: { autoDuration: 10 } }),
            (err: unknown) => err instanceof InvariantViolationError,
        );
    });
});

describe('Value objects', () => {
    test('Reason: defecto y recorte', () => {
        assert.equal(Reason.create(null).value, 'Sin razón especificada');
        assert.equal(Reason.create('x'.repeat(1500)).value.length, 1000);
        assert.equal(Reason.create('  hola  ').value, 'hola');
    });

    test('CaseNumber: rechaza no positivos', () => {
        assert.equal(CaseNumber.create(3).value, 3);
        assert.throws(() => CaseNumber.create(0), InvariantViolationError);
        assert.throws(() => CaseNumber.create(1.5), InvariantViolationError);
    });
});

// ─────────────────────────────────────────
// Tempbans: programar, cancelar, procesar
// ─────────────────────────────────────────

describe('TempBan flow', () => {
    function processor(h: Harness): ProcessExpiredTempBansUseCase {
        return new ProcessExpiredTempBansUseCase(
            h.tempBanRepo,
            h.recordCase,
            h.gateway,
            new FakeClock(new Date()),
            h.logger,
            'bot1',
        );
    }

    test('procesa vencidos: desbanea, registra UNBAN, avisa y completa', async () => {
        const h = setup();
        await h.scheduleTempBan.execute({
            guildId: G, userId: U, moderatorId: MOD, reason: 'raid',
            expiresAt: new Date(Date.now() - 1000),
        });
        const out = await processor(h).execute(50);
        assert.deepEqual(out, { processed: 1, unbanned: 1, skipped: 0 });
        assert.equal(h.gateway.unbans.length, 1);
        assert.equal(h.gateway.notifications.length, 1);
        const history = await h.caseFinder.getUserHistory(G, U, 1, 10);
        assert.equal(history.total, 1);
        assert.equal(history.cases[0]?.case.action, 'UNBAN');
        assert.equal(h.store.tempBans[0]?.isCompleted, true);
    });

    test('guild no disponible: omite sin completar ni registrar', async () => {
        const h = setup();
        h.gateway.nextUnban = 'guild-unavailable';
        await h.scheduleTempBan.execute({
            guildId: G, userId: U, moderatorId: MOD, reason: null,
            expiresAt: new Date(Date.now() - 1000),
        });
        const out = await processor(h).execute(50);
        assert.deepEqual(out, { processed: 0, unbanned: 0, skipped: 1 });
        assert.equal(h.store.tempBans[0]?.isCompleted, false);
        const history = await h.caseFinder.getUserHistory(G, U, 1, 10);
        assert.equal(history.total, 0);
    });

    test('ya desbaneado: registra y completa igual', async () => {
        const h = setup();
        h.gateway.nextUnban = 'already-unbanned';
        await h.scheduleTempBan.execute({
            guildId: G, userId: U, moderatorId: MOD, reason: null,
            expiresAt: new Date(Date.now() - 1000),
        });
        const out = await processor(h).execute(50);
        assert.deepEqual(out, { processed: 1, unbanned: 0, skipped: 0 });
        assert.equal(h.store.tempBans[0]?.isCompleted, true);
    });

    test('cancelar devuelve el registro o null', async () => {
        const h = setup();
        assert.equal(await h.cancelTempBan.execute({ guildId: G, userId: U }), null);
        await h.scheduleTempBan.execute({
            guildId: G, userId: U, moderatorId: MOD, reason: null,
            expiresAt: new Date(Date.now() + 3600_000),
        });
        const cancelled = await h.cancelTempBan.execute({ guildId: G, userId: U });
        assert.equal(cancelled?.isCompleted, true);
    });
});

// ─────────────────────────────────────────
// Finders y DTOs legacy
// ─────────────────────────────────────────

describe('ModerationCaseFinder', () => {
    test('historial pagina en orden descendente', async () => {
        const h = setup();
        await h.recordCase.ban({ guildId: G, userId: U, executorId: MOD, reason: '1', channelId: null });
        await h.recordCase.kick({ guildId: G, userId: U, executorId: MOD, reason: '2', channelId: null });
        await h.recordCase.ban({ guildId: G, userId: U, executorId: MOD, reason: '3', channelId: null });
        const page1 = await h.caseFinder.getUserHistory(G, U, 1, 2);
        assert.equal(page1.total, 3);
        assert.deepEqual(page1.cases.map((c) => c.case.caseNumber.value), [3, 2]);
        const page2 = await h.caseFinder.getUserHistory(G, U, 2, 2);
        assert.deepEqual(page2.cases.map((c) => c.case.caseNumber.value), [1]);
    });

    test('stats agrupa por acción', async () => {
        const h = setup();
        await h.recordCase.ban({ guildId: G, userId: U, executorId: MOD, reason: '1', channelId: null });
        await h.recordCase.ban({ guildId: G, userId: 'u2', executorId: MOD, reason: '2', channelId: null });
        await h.recordCase.kick({ guildId: G, userId: U, executorId: MOD, reason: '3', channelId: null });
        const stats = await h.caseFinder.getModeratorStats(G, MOD);
        assert.equal(stats.total, 3);
        assert.deepEqual(
            stats.byAction.sort((a, b) => a.action.localeCompare(b.action)),
            [{ action: 'BAN', count: 2 }, { action: 'KICK', count: 1 }],
        );
    });
});

describe('DTOs legacy', () => {
    test('caseToLegacyDto conserva la forma que usan los comandos', async () => {
        const h = setup();
        const out = await h.warnUser.execute({ guildId: G, userId: U, executorId: MOD, reason: 'spam', channelId: 'c9' });
        const dto = caseToLegacyDto(out.case, out.warning);
        assert.equal(dto.caseNumber, 1);
        assert.equal(dto.reason, 'spam');
        assert.equal(dto.channelId, 'c9');
        assert.ok(dto.createdAt instanceof Date);
        assert.equal(dto.warning?.active, true);
        const wdto = warningToLegacyDto(out.warning, out.case);
        assert.equal(wdto.case?.caseNumber, 1);
    });

    test('modStatsToLegacyDto usa la forma groupBy', () => {
        const dto = modStatsToLegacyDto([{ action: 'BAN', count: 2 }], 2);
        assert.deepEqual(dto, { stats: [{ action: 'BAN', _count: { action: 2 } }], total: 2 });
    });
});
