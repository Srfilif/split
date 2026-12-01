import type { UseCase } from '../../shared/application/use-case.js';
import type { StarboardEntryData, StarboardRepository, StarboardSettingsData } from '../domain/ports.js';
import { decideStarAction, isValidThreshold, type StarAction } from '../domain/starboard.js';

export type StarboardError = 'INVALID_THRESHOLD';

export class ConfigureStarboardUseCase implements UseCase<
    { guildId: string; channelId?: string | null; threshold?: number; enabled?: boolean; allowSelfStar?: boolean },
    { ok: true; value: StarboardSettingsData } | { ok: false; error: StarboardError }
> {
    private readonly repo: StarboardRepository;

    public constructor(repo: StarboardRepository) {
        this.repo = repo;
    }

    public async execute(input: {
        guildId: string;
        channelId?: string | null;
        threshold?: number;
        enabled?: boolean;
        allowSelfStar?: boolean;
    }): Promise<{ ok: true; value: StarboardSettingsData } | { ok: false; error: StarboardError }> {
        if (input.threshold !== undefined && !isValidThreshold(input.threshold)) {
            return { ok: false, error: 'INVALID_THRESHOLD' };
        }
        const { guildId, ...patch } = input;
        const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
        return { ok: true, value: await this.repo.updateSettings(guildId, clean) };
    }
}

export interface StarChangeInput {
    guildId: string;
    sourceChannelId: string;
    sourceMessageId: string;
    authorId: string;
    /** Estrellas ya filtradas de bots. El caso de uso descarta además la del autor si no se permite. */
    starrerIds: string[];
}

export type StarChangeResult =
    { ignored: true } | { ignored: false; action: StarAction; channelId: string; entry: StarboardEntryData };

/** Decide qué hacer en el starboard cuando cambian las estrellas de un mensaje. */
export class HandleStarChangeUseCase implements UseCase<StarChangeInput, StarChangeResult> {
    private readonly repo: StarboardRepository;

    public constructor(repo: StarboardRepository) {
        this.repo = repo;
    }

    public async execute(input: StarChangeInput): Promise<StarChangeResult> {
        const settings = await this.repo.getSettings(input.guildId);
        if (!settings.enabled || !settings.channelId) return { ignored: true };
        // No se hace starboard del propio canal del starboard (evita bucles).
        if (input.sourceChannelId === settings.channelId) return { ignored: true };

        const count = new Set(input.starrerIds.filter((id) => settings.allowSelfStar || id !== input.authorId)).size;
        const existing = await this.repo.findEntry(input.guildId, input.sourceMessageId);
        const action = decideStarAction({
            count,
            threshold: settings.threshold,
            alreadyPosted: existing?.starboardMessageId != null,
        });
        const entry: StarboardEntryData = {
            guildId: input.guildId,
            sourceChannelId: input.sourceChannelId,
            sourceMessageId: input.sourceMessageId,
            authorId: input.authorId,
            starboardMessageId: existing?.starboardMessageId ?? null,
            starCount: count,
        };
        if (action.kind === 'none' && !existing)
            return { ignored: false, action, channelId: settings.channelId, entry };
        await this.repo.saveEntry(entry);
        return { ignored: false, action, channelId: settings.channelId, entry };
    }
}

/** Registra el id del mensaje publicado (o null al retirarlo). */
export class SetStarboardMessageUseCase implements UseCase<
    { entry: StarboardEntryData; starboardMessageId: string | null },
    void
> {
    private readonly repo: StarboardRepository;

    public constructor(repo: StarboardRepository) {
        this.repo = repo;
    }

    public execute(input: { entry: StarboardEntryData; starboardMessageId: string | null }): Promise<void> {
        return this.repo.saveEntry({ ...input.entry, starboardMessageId: input.starboardMessageId });
    }
}

export class StarboardFinder {
    private readonly repo: StarboardRepository;

    public constructor(repo: StarboardRepository) {
        this.repo = repo;
    }

    public settings(guildId: string): Promise<StarboardSettingsData> {
        return this.repo.getSettings(guildId);
    }
}
