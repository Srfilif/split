/**
 * Casos de uso de sugerencias. Devuelven uniones honestas; el I/O de
 * Discord (paneles, votos, logs) queda en la fachada.
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { SuggestionSettingsStore } from '../../settings/suggestions.store.js';
import { SUGGESTION_MIN_LENGTH } from '../domain/suggestion.js';
import type { SuggestionData, SuggestionRepository, VoteCounts } from '../domain/ports.js';

export interface SubmitSuggestionInput {
    guildId: string;
    userId: string;
    contentRaw: string | null;
}

export type SubmitSuggestionResult =
    | { submitted: true; suggestion: SuggestionData; autoApprove: boolean; channelId: string }
    | { submitted: false; error: 'DISABLED' | 'NO_CHANNEL' | 'TOO_SHORT' };

export class SubmitSuggestionUseCase implements UseCase<SubmitSuggestionInput, SubmitSuggestionResult> {
    private readonly suggestions: SuggestionRepository;
    private readonly settings: SuggestionSettingsStore;

    public constructor(suggestions: SuggestionRepository, settings: SuggestionSettingsStore) {
        this.suggestions = suggestions;
        this.settings = settings;
    }

    public async execute(input: SubmitSuggestionInput): Promise<SubmitSuggestionResult> {
        const settings = await this.settings.getSettings(input.guildId);
        if (!settings.enabled) return { submitted: false, error: 'DISABLED' };
        if (!settings.channelId) return { submitted: false, error: 'NO_CHANNEL' };
        const content = input.contentRaw?.trim() ?? '';
        if (content.length < SUGGESTION_MIN_LENGTH) return { submitted: false, error: 'TOO_SHORT' };
        const number = await this.suggestions.nextNumber(input.guildId);
        const suggestion = await this.suggestions.createSuggestion({
            guildId: input.guildId,
            number,
            userId: input.userId,
            content,
        });
        return { submitted: true, suggestion, autoApprove: settings.autoApprove, channelId: settings.channelId };
    }
}

export type ReviewSuggestionResult =
    { reviewed: true; suggestion: SuggestionData } | { reviewed: false; error: 'ALREADY_REVIEWED' | 'FORBIDDEN' };

export class ReviewSuggestionUseCase implements UseCase<
    { id: number; reviewerId: string; approved: boolean; reason?: string | null; canReview: boolean },
    ReviewSuggestionResult
> {
    private readonly suggestions: SuggestionRepository;

    public constructor(suggestions: SuggestionRepository) {
        this.suggestions = suggestions;
    }

    public async execute(input: {
        id: number;
        reviewerId: string;
        approved: boolean;
        reason?: string | null;
        canReview: boolean;
    }): Promise<ReviewSuggestionResult> {
        const suggestion = await this.suggestions.getById(input.id);
        if (!suggestion || suggestion.status !== 'PENDING') return { reviewed: false, error: 'ALREADY_REVIEWED' };
        if (!input.canReview) return { reviewed: false, error: 'FORBIDDEN' };
        const updated = await this.suggestions.review(
            input.id,
            input.approved ? 'APPROVED' : 'REJECTED',
            input.reviewerId,
            input.reason ?? null,
        );
        return { reviewed: true, suggestion: updated };
    }
}

export type VoteResult =
    | { voted: true; changed: true; flipped: boolean; counts: VoteCounts; suggestion: SuggestionData }
    | { voted: true; changed: false }
    | { voted: false; error: 'NOT_VOTABLE' };

export class VoteSuggestionUseCase implements UseCase<{ id: number; userId: string; up: boolean }, VoteResult> {
    private readonly suggestions: SuggestionRepository;

    public constructor(suggestions: SuggestionRepository) {
        this.suggestions = suggestions;
    }

    public async execute(input: { id: number; userId: string; up: boolean }): Promise<VoteResult> {
        const suggestion = await this.suggestions.getById(input.id);
        if (!suggestion || suggestion.status !== 'APPROVED') return { voted: false, error: 'NOT_VOTABLE' };
        const result = await this.suggestions.upsertVote(suggestion.id, input.userId, input.up);
        if (!result.changed) return { voted: true, changed: false };
        const counts = await this.suggestions.countVotes(suggestion.id);
        return { voted: true, changed: true, flipped: result.flipped, counts, suggestion };
    }
}

export class SetSuggestionMessageUseCase implements UseCase<{ id: number; messageId: string }, void> {
    private readonly suggestions: SuggestionRepository;

    public constructor(suggestions: SuggestionRepository) {
        this.suggestions = suggestions;
    }

    public async execute(input: { id: number; messageId: string }): Promise<void> {
        await this.suggestions.setMessageId(input.id, input.messageId);
    }
}

export class SuggestionFinder {
    private readonly suggestions: SuggestionRepository;

    public constructor(suggestions: SuggestionRepository) {
        this.suggestions = suggestions;
    }

    public getById(id: number): Promise<SuggestionData | null> {
        return this.suggestions.getById(id);
    }

    public listByStatus(guildId: string, status: string, limit = 10): Promise<SuggestionData[]> {
        return this.suggestions.listByStatus(guildId, status, limit);
    }
}
