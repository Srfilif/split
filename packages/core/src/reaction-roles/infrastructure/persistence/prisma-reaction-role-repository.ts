import type { PrismaClient, ReactionRoleItem, ReactionRolePanel } from '@prisma/client';
import type {
    NewReactionRolePanel,
    ReactionRoleItemData,
    ReactionRolePanelData,
    ReactionRolePanelRepository,
} from '../../domain/ports.js';

type PanelRow = ReactionRolePanel & { items: ReactionRoleItem[] };

const WITH_ITEMS = { items: { orderBy: { id: 'asc' as const } } };

function toData(row: PanelRow): ReactionRolePanelData {
    return {
        id: row.id,
        guildId: row.guildId,
        channelId: row.channelId,
        messageId: row.messageId,
        title: row.title,
        description: row.description,
        items: row.items.map((i) => ({ roleId: i.roleId, label: i.label, emoji: i.emoji })),
    };
}

export class PrismaReactionRolePanelRepository implements ReactionRolePanelRepository {
    private readonly prisma: PrismaClient;

    public constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    public async create(data: NewReactionRolePanel): Promise<ReactionRolePanelData> {
        return toData(await this.prisma.reactionRolePanel.create({ data, include: WITH_ITEMS }));
    }

    public async findById(guildId: string, panelId: number): Promise<ReactionRolePanelData | null> {
        const row = await this.prisma.reactionRolePanel.findFirst({
            where: { id: panelId, guildId },
            include: WITH_ITEMS,
        });
        return row ? toData(row) : null;
    }

    public async listByGuild(guildId: string): Promise<ReactionRolePanelData[]> {
        const rows = await this.prisma.reactionRolePanel.findMany({
            where: { guildId },
            include: WITH_ITEMS,
            orderBy: { id: 'asc' },
        });
        return rows.map(toData);
    }

    public async addItem(panelId: number, item: ReactionRoleItemData): Promise<void> {
        await this.prisma.reactionRoleItem.create({ data: { panelId, ...item } });
    }

    public async removeItem(panelId: number, roleId: string): Promise<boolean> {
        const { count } = await this.prisma.reactionRoleItem.deleteMany({ where: { panelId, roleId } });
        return count > 0;
    }

    public async setMessageId(panelId: number, messageId: string): Promise<void> {
        await this.prisma.reactionRolePanel.update({ where: { id: panelId }, data: { messageId } });
    }

    public async delete(guildId: string, panelId: number): Promise<boolean> {
        const { count } = await this.prisma.reactionRolePanel.deleteMany({ where: { id: panelId, guildId } });
        return count > 0;
    }
}
