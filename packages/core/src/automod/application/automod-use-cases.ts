import type { UseCase } from '../../shared/application/use-case.js';
import type {
    AutomodStrikeRepository,
    AutomodWhitelistWordRepository,
    NewStrikeData,
    StrikeData,
    StrikeQuery,
} from '../domain/ports.js';

const MAX_CONTENT_LENGTH = 200;

/** Registra un strike truncando el fragmento del mensaje (privacidad). */
export class RecordStrikeUseCase implements UseCase<NewStrikeData, void> {
    private readonly strikes: AutomodStrikeRepository;

    public constructor(strikes: AutomodStrikeRepository) {
        this.strikes = strikes;
    }

    public execute(input: NewStrikeData): Promise<void> {
        return this.strikes.add({ ...input, content: input.content?.slice(0, MAX_CONTENT_LENGTH) ?? null });
    }
}

export class ClearStrikesUseCase implements UseCase<{ guildId: string; userId: string }, { count: number }> {
    private readonly strikes: AutomodStrikeRepository;

    public constructor(strikes: AutomodStrikeRepository) {
        this.strikes = strikes;
    }

    public async execute(input: { guildId: string; userId: string }): Promise<{ count: number }> {
        return { count: await this.strikes.clear(input.guildId, input.userId) };
    }
}

export class AutomodFinder {
    private readonly strikes: AutomodStrikeRepository;
    private readonly whitelist: AutomodWhitelistWordRepository;

    public constructor(strikes: AutomodStrikeRepository, whitelist: AutomodWhitelistWordRepository) {
        this.strikes = strikes;
        this.whitelist = whitelist;
    }

    public getStrikes(guildId: string, query: StrikeQuery = {}): Promise<{ strikes: StrikeData[]; total: number }> {
        return this.strikes.list(guildId, { limit: 20, skip: 0, ...query });
    }

    public getWhitelistWords(guildId: string): Promise<string[]> {
        return this.whitelist.list(guildId);
    }
}
