import type { UseCase } from '../../shared/application/use-case.js';
import type { IClock } from '../../shared/application/ports.js';
import type { AntiRaidRepository, AntiRaidSettingsData } from '../domain/ports.js';
import { validateConfig, type AntiRaidAction, type AntiRaidConfigError, type JoinTracker } from '../domain/antiraid.js';

export interface ConfigureAntiRaidInput {
    guildId: string;
    enabled?: boolean;
    joinThreshold?: number;
    windowSeconds?: number;
    action?: string;
    alertChannelId?: string | null;
}

export class ConfigureAntiRaidUseCase implements UseCase<
    ConfigureAntiRaidInput,
    { ok: true; value: AntiRaidSettingsData } | { ok: false; error: AntiRaidConfigError }
> {
    private readonly repo: AntiRaidRepository;
    private readonly tracker: JoinTracker;

    public constructor(repo: AntiRaidRepository, tracker: JoinTracker) {
        this.repo = repo;
        this.tracker = tracker;
    }

    public async execute(
        input: ConfigureAntiRaidInput,
    ): Promise<{ ok: true; value: AntiRaidSettingsData } | { ok: false; error: AntiRaidConfigError }> {
        const error = validateConfig(input);
        if (error) return { ok: false, error };
        const { guildId, ...patch } = input;
        const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        // Reconfigurar reinicia el detector: no arrastra un "modo oleada" con la configuración vieja.
        this.tracker.reset(guildId);
        return { ok: true, value: await this.repo.updateSettings(guildId, clean) };
    }
}

export type JoinDecision =
    | { kind: 'none' }
    | { kind: 'raid'; action: AntiRaidAction; userIds: string[]; triggered: boolean; alertChannelId: string | null };

export class HandleMemberJoinUseCase implements UseCase<{ guildId: string; userId: string }, JoinDecision> {
    private readonly repo: AntiRaidRepository;
    private readonly tracker: JoinTracker;
    private readonly clock: IClock;

    public constructor(repo: AntiRaidRepository, tracker: JoinTracker, clock: IClock) {
        this.repo = repo;
        this.tracker = tracker;
        this.clock = clock;
    }

    public async execute(input: { guildId: string; userId: string }): Promise<JoinDecision> {
        const settings = await this.repo.getSettings(input.guildId);
        if (!settings.enabled) return { kind: 'none' };
        const verdict = this.tracker.record(
            input.guildId,
            input.userId,
            this.clock.now().getTime(),
            settings.joinThreshold,
            settings.windowSeconds,
        );
        if (!verdict.raid) return { kind: 'none' };
        return {
            kind: 'raid',
            action: settings.action,
            userIds: verdict.userIds,
            triggered: verdict.triggered,
            alertChannelId: settings.alertChannelId,
        };
    }
}

export class AntiRaidFinder {
    private readonly repo: AntiRaidRepository;

    public constructor(repo: AntiRaidRepository) {
        this.repo = repo;
    }

    public settings(guildId: string): Promise<AntiRaidSettingsData> {
        return this.repo.getSettings(guildId);
    }
}
