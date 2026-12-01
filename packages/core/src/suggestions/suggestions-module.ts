/**
 * Raíz de composición del contexto de sugerencias.
 */
import type { PrismaClient } from '@prisma/client';
import { PrismaSuggestionSettingsStore } from '../settings/suggestions.store.js';
import {
    ReviewSuggestionUseCase,
    SetSuggestionMessageUseCase,
    SubmitSuggestionUseCase,
    SuggestionFinder,
    VoteSuggestionUseCase,
} from './application/suggestion-commands.js';
import { PrismaSuggestionRepository } from './infrastructure/persistence/prisma-suggestion-repository.js';

export interface SuggestionsModuleDeps {
    prisma: PrismaClient;
}

export function createSuggestionsModule(deps: SuggestionsModuleDeps) {
    const suggestions = new PrismaSuggestionRepository(deps.prisma);
    const settings = new PrismaSuggestionSettingsStore(deps.prisma);

    return {
        submit: new SubmitSuggestionUseCase(suggestions, settings),
        review: new ReviewSuggestionUseCase(suggestions),
        vote: new VoteSuggestionUseCase(suggestions),
        setMessage: new SetSuggestionMessageUseCase(suggestions),
        finder: new SuggestionFinder(suggestions),
        suggestions,
        settings,
    };
}

export type SuggestionsModule = ReturnType<typeof createSuggestionsModule>;
