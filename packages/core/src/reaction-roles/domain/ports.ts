/**
 * Puertos del contexto de reaction roles (roles por botón).
 */
export interface ReactionRoleItemData {
    roleId: string;
    label: string;
    emoji: string | null;
}

export interface ReactionRolePanelData {
    id: number;
    guildId: string;
    channelId: string;
    messageId: string | null;
    title: string;
    description: string | null;
    items: ReactionRoleItemData[];
}

export interface NewReactionRolePanel {
    guildId: string;
    channelId: string;
    title: string;
    description: string | null;
}

export interface ReactionRolePanelRepository {
    create(data: NewReactionRolePanel): Promise<ReactionRolePanelData>;
    findById(guildId: string, panelId: number): Promise<ReactionRolePanelData | null>;
    listByGuild(guildId: string): Promise<ReactionRolePanelData[]>;
    addItem(panelId: number, item: ReactionRoleItemData): Promise<void>;
    removeItem(panelId: number, roleId: string): Promise<boolean>;
    setMessageId(panelId: number, messageId: string): Promise<void>;
    delete(guildId: string, panelId: number): Promise<boolean>;
}
