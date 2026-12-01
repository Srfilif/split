export interface PollData {
    id: number;
    guildId: string;
    channelId: string;
    messageId: string | null;
    question: string;
    options: string[];
    closed: boolean;
    createdBy: string;
}

export interface NewPoll {
    guildId: string;
    channelId: string;
    question: string;
    options: string[];
    createdBy: string;
}

export interface PollRepository {
    create(data: NewPoll): Promise<PollData>;
    findById(guildId: string, pollId: number): Promise<PollData | null>;
    setMessageId(pollId: number, messageId: string): Promise<void>;
    /** Un voto por usuario: si ya votó, se cambia la opción. */
    upsertVote(pollId: number, userId: string, optionIndex: number): Promise<void>;
    votes(pollId: number): Promise<number[]>;
    close(guildId: string, pollId: number): Promise<boolean>;
}
