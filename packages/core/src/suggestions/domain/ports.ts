/**
 * Puertos del contexto de sugerencias.
 */

export interface SuggestionData {
    id: number;
    guildId: string;
    settingsId: number;
    number: number;
    userId: string;
    content: string;
    status: string;
    messageId: string | null;
    reviewedBy: string | null;
    reviewNote: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface NewSuggestionData {
    guildId: string;
    number: number;
    userId: string;
    content: string;
}

export interface VoteCounts {
    up: number;
    down: number;
}

export interface SuggestionRepository {
    nextNumber(guildId: string): Promise<number>;
    createSuggestion(data: NewSuggestionData): Promise<SuggestionData>;
    getById(id: number): Promise<SuggestionData | null>;
    setMessageId(id: number, messageId: string): Promise<void>;
    review(
        id: number,
        status: 'APPROVED' | 'REJECTED',
        reviewedBy: string,
        reviewNote: string | null,
    ): Promise<SuggestionData>;
    upsertVote(suggestionId: number, userId: string, up: boolean): Promise<{ changed: boolean; flipped: boolean }>;
    countVotes(suggestionId: number): Promise<VoteCounts>;
    listByStatus(guildId: string, status: string, limit: number): Promise<SuggestionData[]>;
}
