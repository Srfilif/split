import type { UseCase } from '../../shared/application/use-case.js';
import type { NewPoll, PollData, PollRepository } from '../domain/ports.js';
import { tallyVotes, validatePollDraft, type PollTally, type PollValidationError } from '../domain/poll.js';

export type PollError = PollValidationError | 'POLL_NOT_FOUND' | 'POLL_CLOSED' | 'INVALID_OPTION';
export type PollResult<T> = { ok: true; value: T } | { ok: false; error: PollError };

export class CreatePollUseCase implements UseCase<
    Omit<NewPoll, 'options'> & { options: string[] },
    PollResult<PollData>
> {
    private readonly polls: PollRepository;

    public constructor(polls: PollRepository) {
        this.polls = polls;
    }

    public async execute(input: NewPoll): Promise<PollResult<PollData>> {
        const checked = validatePollDraft({ question: input.question, options: input.options });
        if (!checked.ok) return checked;
        const poll = await this.polls.create({ ...input, ...checked.draft });
        return { ok: true, value: poll };
    }
}

export interface CastVoteInput {
    guildId: string;
    pollId: number;
    userId: string;
    optionIndex: number;
}

export class CastVoteUseCase implements UseCase<CastVoteInput, PollResult<{ poll: PollData; tally: PollTally }>> {
    private readonly polls: PollRepository;

    public constructor(polls: PollRepository) {
        this.polls = polls;
    }

    public async execute(input: CastVoteInput): Promise<PollResult<{ poll: PollData; tally: PollTally }>> {
        const poll = await this.polls.findById(input.guildId, input.pollId);
        if (!poll) return { ok: false, error: 'POLL_NOT_FOUND' };
        if (poll.closed) return { ok: false, error: 'POLL_CLOSED' };
        if (!Number.isInteger(input.optionIndex) || input.optionIndex < 0 || input.optionIndex >= poll.options.length) {
            return { ok: false, error: 'INVALID_OPTION' };
        }
        await this.polls.upsertVote(poll.id, input.userId, input.optionIndex);
        return { ok: true, value: { poll, tally: tallyVotes(poll.options, await this.polls.votes(poll.id)) } };
    }
}

export class ClosePollUseCase implements UseCase<
    { guildId: string; pollId: number },
    PollResult<{ poll: PollData; tally: PollTally }>
> {
    private readonly polls: PollRepository;

    public constructor(polls: PollRepository) {
        this.polls = polls;
    }

    public async execute(input: {
        guildId: string;
        pollId: number;
    }): Promise<PollResult<{ poll: PollData; tally: PollTally }>> {
        const poll = await this.polls.findById(input.guildId, input.pollId);
        if (!poll) return { ok: false, error: 'POLL_NOT_FOUND' };
        if (poll.closed) return { ok: false, error: 'POLL_CLOSED' };
        await this.polls.close(input.guildId, input.pollId);
        const closed = { ...poll, closed: true };
        return { ok: true, value: { poll: closed, tally: tallyVotes(poll.options, await this.polls.votes(poll.id)) } };
    }
}

export class PollFinder {
    private readonly polls: PollRepository;

    public constructor(polls: PollRepository) {
        this.polls = polls;
    }

    public async results(guildId: string, pollId: number): Promise<{ poll: PollData; tally: PollTally } | null> {
        const poll = await this.polls.findById(guildId, pollId);
        return poll ? { poll, tally: tallyVotes(poll.options, await this.polls.votes(poll.id)) } : null;
    }
}
