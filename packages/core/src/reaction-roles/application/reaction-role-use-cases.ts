import type { UseCase } from '../../shared/application/use-case.js';
import type { NewReactionRolePanel, ReactionRolePanelData, ReactionRolePanelRepository } from '../domain/ports.js';
import { MAX_ITEMS_PER_PANEL, decideToggle, type RoleToggle } from '../domain/rules.js';

export type ReactionRoleError = 'PANEL_NOT_FOUND' | 'PANEL_FULL' | 'ROLE_ALREADY_IN_PANEL' | 'ROLE_NOT_IN_PANEL';

export type PanelResult<T> = { ok: true; value: T } | { ok: false; error: ReactionRoleError };

export interface CreatePanelInput {
    guildId: string;
    channelId: string;
    title: string;
    description?: string | null;
}

export class CreatePanelUseCase implements UseCase<CreatePanelInput, ReactionRolePanelData> {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public execute(input: CreatePanelInput): Promise<ReactionRolePanelData> {
        const data: NewReactionRolePanel = { ...input, description: input.description ?? null };
        return this.panels.create(data);
    }
}

export interface AddPanelRoleInput {
    guildId: string;
    panelId: number;
    roleId: string;
    label: string;
    emoji?: string | null;
}

export class AddPanelRoleUseCase implements UseCase<AddPanelRoleInput, PanelResult<ReactionRolePanelData>> {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public async execute(input: AddPanelRoleInput): Promise<PanelResult<ReactionRolePanelData>> {
        const panel = await this.panels.findById(input.guildId, input.panelId);
        if (!panel) return { ok: false, error: 'PANEL_NOT_FOUND' };
        if (panel.items.length >= MAX_ITEMS_PER_PANEL) return { ok: false, error: 'PANEL_FULL' };
        if (panel.items.some((item) => item.roleId === input.roleId)) {
            return { ok: false, error: 'ROLE_ALREADY_IN_PANEL' };
        }
        const item = { roleId: input.roleId, label: input.label, emoji: input.emoji ?? null };
        await this.panels.addItem(panel.id, item);
        return { ok: true, value: { ...panel, items: [...panel.items, item] } };
    }
}

export interface PanelRoleRef {
    guildId: string;
    panelId: number;
    roleId: string;
}

export class RemovePanelRoleUseCase implements UseCase<PanelRoleRef, PanelResult<ReactionRolePanelData>> {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public async execute(input: PanelRoleRef): Promise<PanelResult<ReactionRolePanelData>> {
        const panel = await this.panels.findById(input.guildId, input.panelId);
        if (!panel) return { ok: false, error: 'PANEL_NOT_FOUND' };
        if (!(await this.panels.removeItem(panel.id, input.roleId))) return { ok: false, error: 'ROLE_NOT_IN_PANEL' };
        return { ok: true, value: { ...panel, items: panel.items.filter((item) => item.roleId !== input.roleId) } };
    }
}

export class DeletePanelUseCase implements UseCase<
    { guildId: string; panelId: number },
    PanelResult<ReactionRolePanelData>
> {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public async execute(input: { guildId: string; panelId: number }): Promise<PanelResult<ReactionRolePanelData>> {
        const panel = await this.panels.findById(input.guildId, input.panelId);
        if (!panel) return { ok: false, error: 'PANEL_NOT_FOUND' };
        await this.panels.delete(input.guildId, input.panelId);
        return { ok: true, value: panel };
    }
}

export class SetReactionPanelMessageUseCase implements UseCase<{ panelId: number; messageId: string }, void> {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public execute(input: { panelId: number; messageId: string }): Promise<void> {
        return this.panels.setMessageId(input.panelId, input.messageId);
    }
}

/** Resuelve qué hacer al pulsar un botón: añadir o quitar el rol (solo si pertenece al panel). */
export class ResolveRoleToggleUseCase implements UseCase<
    PanelRoleRef & { memberRoleIds: string[] },
    PanelResult<RoleToggle>
> {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public async execute(input: PanelRoleRef & { memberRoleIds: string[] }): Promise<PanelResult<RoleToggle>> {
        const panel = await this.panels.findById(input.guildId, input.panelId);
        if (!panel) return { ok: false, error: 'PANEL_NOT_FOUND' };
        if (!panel.items.some((item) => item.roleId === input.roleId)) return { ok: false, error: 'ROLE_NOT_IN_PANEL' };
        return { ok: true, value: decideToggle(input.memberRoleIds, input.roleId) };
    }
}

export class ReactionRoleFinder {
    private readonly panels: ReactionRolePanelRepository;

    public constructor(panels: ReactionRolePanelRepository) {
        this.panels = panels;
    }

    public list(guildId: string): Promise<ReactionRolePanelData[]> {
        return this.panels.listByGuild(guildId);
    }

    public get(guildId: string, panelId: number): Promise<ReactionRolePanelData | null> {
        return this.panels.findById(guildId, panelId);
    }
}
