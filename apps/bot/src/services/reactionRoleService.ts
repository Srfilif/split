/**
 * Fachada de reaction roles: delega las reglas en @split/core y hace el I/O de Discord
 * (publicar el panel con botones y alternar roles).
 */
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    type ButtonInteraction,
    type GuildTextBasedChannel,
} from 'discord.js';
import { buildCustomId, createReactionRolesModule, parseCustomId } from '@split/core';
import type { ReactionRolePanelData } from '@split/core';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let mod: ReturnType<typeof createReactionRolesModule> | null = null;

function ctx() {
    if (!mod) mod = createReactionRolesModule({ prisma: db.getPrisma() });
    return mod;
}

const BUTTONS_PER_ROW = 5;

export function buildPanelMessage(panel: ReactionRolePanelData) {
    const embed = new EmbedBuilder()
        .setTitle(panel.title)
        .setDescription(panel.description ?? 'Pulsa un botón para obtener o quitarte el rol.')
        .setColor(0x7c5cff);

    const rows: ActionRowBuilder<ButtonBuilder>[] = [];
    panel.items.forEach((item, index) => {
        if (index % BUTTONS_PER_ROW === 0) rows.push(new ActionRowBuilder<ButtonBuilder>());
        const button = new ButtonBuilder()
            .setCustomId(buildCustomId(panel.id, item.roleId))
            .setLabel(item.label)
            .setStyle(ButtonStyle.Secondary);
        if (item.emoji) button.setEmoji(item.emoji);
        rows[rows.length - 1]?.addComponents(button);
    });
    return { embeds: [embed], components: rows };
}

class ReactionRoleService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createReactionRolesModule> | null) {
        mod = custom;
    }

    get core() {
        return ctx();
    }

    /** Publica (o edita) el mensaje del panel y guarda su messageId. */
    async publish(panel: ReactionRolePanelData, channel: GuildTextBasedChannel) {
        const payload = buildPanelMessage(panel);
        if (panel.messageId) {
            const existing = await channel.messages.fetch(panel.messageId).catch(() => null);
            if (existing) {
                await existing.edit(payload);
                return existing;
            }
        }
        const message = await channel.send(payload);
        await ctx().setMessage.execute({ panelId: panel.id, messageId: message.id });
        return message;
    }

    /** Maneja el clic de un botón de panel. Devuelve true si el customId era de reaction roles. */
    async handleButton(interaction: ButtonInteraction): Promise<boolean> {
        const ref = parseCustomId(interaction.customId);
        if (!ref || !interaction.inCachedGuild()) return false;

        const result = await ctx().resolveToggle.execute({
            guildId: interaction.guildId,
            panelId: ref.panelId,
            roleId: ref.roleId,
            memberRoleIds: [...interaction.member.roles.cache.keys()],
        });
        if (!result.ok) {
            await interaction.reply({ content: '❌ Este botón ya no está activo.', flags: 64 });
            return true;
        }

        const role = interaction.guild.roles.cache.get(ref.roleId);
        if (!role || role.managed || !role.editable) {
            await interaction.reply({
                content: '❌ No puedo gestionar ese rol (revisa mi jerarquía de roles).',
                flags: 64,
            });
            return true;
        }

        try {
            if (result.value === 'add') await interaction.member.roles.add(role, 'Reaction role');
            else await interaction.member.roles.remove(role, 'Reaction role');
        } catch (err) {
            Logger.warn(`[ReactionRoles] No se pudo alternar ${role.id}: ${(err as Error).message}`);
            await interaction.reply({ content: '❌ No pude cambiar tu rol.', flags: 64 });
            return true;
        }

        await interaction.reply({
            content:
                result.value === 'add'
                    ? `✅ Ahora tienes el rol **${role.name}**.`
                    : `➖ Te quité el rol **${role.name}**.`,
            flags: 64,
        });
        return true;
    }
}

export default new ReactionRoleService();
