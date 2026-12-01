import type { UseCase } from '../../shared/application/use-case.js';
import type { TempVoiceRepository, TempVoiceSettingsData } from '../domain/ports.js';
import { decideVoiceAction, isValidTemplate, type VoiceDecision } from '../domain/temp-voice.js';

export class ConfigureTempVoiceUseCase implements UseCase<
    {
        guildId: string;
        enabled?: boolean;
        triggerChannelId?: string | null;
        categoryId?: string | null;
        nameTemplate?: string;
    },
    { ok: true; value: TempVoiceSettingsData } | { ok: false; error: 'INVALID_TEMPLATE' }
> {
    private readonly repo: TempVoiceRepository;

    public constructor(repo: TempVoiceRepository) {
        this.repo = repo;
    }

    public async execute(input: {
        guildId: string;
        enabled?: boolean;
        triggerChannelId?: string | null;
        categoryId?: string | null;
        nameTemplate?: string;
    }): Promise<{ ok: true; value: TempVoiceSettingsData } | { ok: false; error: 'INVALID_TEMPLATE' }> {
        if (input.nameTemplate !== undefined && !isValidTemplate(input.nameTemplate)) {
            return { ok: false, error: 'INVALID_TEMPLATE' };
        }
        const { guildId, ...patch } = input;
        const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        return { ok: true, value: await this.repo.updateSettings(guildId, clean) };
    }
}

export interface VoiceChangeInput {
    guildId: string;
    userId: string;
    username: string;
    beforeChannelId: string | null;
    afterChannelId: string | null;
    /** Miembros que quedan en el canal que se dejó (ya sin el usuario). */
    beforeMemberCount: number;
}

/** Traduce un cambio de voz en acciones para el adaptador (crear sala / borrar sala). */
export class HandleVoiceChangeUseCase implements UseCase<VoiceChangeInput, VoiceDecision[]> {
    private readonly repo: TempVoiceRepository;

    public constructor(repo: TempVoiceRepository) {
        this.repo = repo;
    }

    public async execute(input: VoiceChangeInput): Promise<VoiceDecision[]> {
        const settings = await this.repo.getSettings(input.guildId);
        const beforeIsTemporary = input.beforeChannelId ? await this.repo.isTemporary(input.beforeChannelId) : false;
        // Aunque esté desactivado, las salas ya creadas se siguen limpiando.
        const decisions = decideVoiceAction({
            userId: input.userId,
            username: input.username,
            triggerChannelId: settings.enabled ? settings.triggerChannelId : null,
            categoryId: settings.categoryId,
            nameTemplate: settings.nameTemplate,
            afterChannelId: input.afterChannelId,
            beforeChannelId: input.beforeChannelId,
            beforeIsTemporary,
            beforeMemberCount: input.beforeMemberCount,
        });
        return decisions;
    }
}

export class RegisterTempChannelUseCase implements UseCase<
    { guildId: string; channelId: string; ownerId: string },
    void
> {
    private readonly repo: TempVoiceRepository;

    public constructor(repo: TempVoiceRepository) {
        this.repo = repo;
    }

    public execute(input: { guildId: string; channelId: string; ownerId: string }): Promise<void> {
        return this.repo.registerChannel(input.guildId, input.channelId, input.ownerId);
    }
}

export class ForgetTempChannelUseCase implements UseCase<{ channelId: string }, boolean> {
    private readonly repo: TempVoiceRepository;

    public constructor(repo: TempVoiceRepository) {
        this.repo = repo;
    }

    public execute(input: { channelId: string }): Promise<boolean> {
        return this.repo.unregisterChannel(input.channelId);
    }
}

export class TempVoiceFinder {
    private readonly repo: TempVoiceRepository;

    public constructor(repo: TempVoiceRepository) {
        this.repo = repo;
    }

    public settings(guildId: string): Promise<TempVoiceSettingsData> {
        return this.repo.getSettings(guildId);
    }

    public channels(guildId: string): Promise<string[]> {
        return this.repo.listChannels(guildId);
    }
}
