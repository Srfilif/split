export interface CustomCommandData {
    id: number;
    guildId: string;
    name: string;
    response: string;
    createdBy: string;
}

export interface CustomCommandRepository {
    create(data: Omit<CustomCommandData, 'id'>): Promise<CustomCommandData>;
    find(guildId: string, name: string): Promise<CustomCommandData | null>;
    list(guildId: string): Promise<CustomCommandData[]>;
    count(guildId: string): Promise<number>;
    delete(guildId: string, name: string): Promise<boolean>;
}
