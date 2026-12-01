/**
 * Menús de roles: desplegable o botones. El menú es un conjunto de roles: elegir da los elegidos y quita los
 * demás del menú. Los roles ajenos al menú no se tocan nunca, aunque alguien manipule la interacción.
 * customIds: rmenu:<menú> (desplegable) · rmenu:<menú>:<rol> (botón)
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, StringSelectMenuBuilder } from 'discord.js';
import { PrismaRoleMenuStore, computeSelectionChanges, toggleAction } from '@split/core';
import type { RoleMenuData } from '@split/core';
import { parseRoleMenuConfig } from '@split/contracts';
import type { RoleMenuConfig } from '@split/contracts';
import db from '../database/index.js';
import Logger from '../utils/logger.js';
import { appendRows, buildTemplatedPayload } from '../utils/messageTemplate.js';
import autoRolesService from './autoRolesService.js';

let store: PrismaRoleMenuStore | null = null;
const menus = () => (store ??= new PrismaRoleMenuStore(db.getPrisma()));

const EPHEMERAL = MessageFlags.Ephemeral;
const SWEEP_MS = 10_000;

class RoleMenuService {
    private timer: ReturnType<typeof setInterval> | null = null;

    start(client) {
        if (this.timer) return;
        this.timer = setInterval(() => {
            void this.publishPending(client).catch((error) => Logger.warn(`[RoleMenus] publicar: ${error.message}`));
        }, SWEEP_MS);
        this.timer.unref();
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    buildPayload(menu: RoleMenuData, config: RoleMenuConfig, guildName: string) {
        const resolve = (text: string) =>
            text.replace(/\{server\.name\}/g, guildName).replace(/\{menu\.name\}/g, menu.name);
        const rows: ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>[] = [];
        if (config.mode === 'dropdown') {
            const select = new StringSelectMenuBuilder()
                .setCustomId(`rmenu:${menu.id}`)
                .setPlaceholder(config.placeholder.slice(0, 150) || 'Selecciona tus roles')
                .setMinValues(0)
                .setMaxValues(Math.min(config.maxSelect, config.items.length))
                .addOptions(
                    config.items.map((item) => ({
                        label: item.label.slice(0, 100),
                        value: item.roleId,
                        ...(item.description ? { description: item.description.slice(0, 100) } : {}),
                        ...(item.emoji ? { emoji: item.emoji } : {}),
                    })),
                );
            rows.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select));
        } else {
            for (let i = 0; i < config.items.length; i += 5) {
                const row = new ActionRowBuilder<ButtonBuilder>();
                for (const item of config.items.slice(i, i + 5)) {
                    const button = new ButtonBuilder()
                        .setCustomId(`rmenu:${menu.id}:${item.roleId}`)
                        .setLabel(item.label.slice(0, 80))
                        .setStyle(ButtonStyle.Secondary);
                    if (item.emoji) button.setEmoji(item.emoji);
                    row.addComponents(button);
                }
                rows.push(row);
            }
        }
        return appendRows(buildTemplatedPayload(config.message, resolve), rows as ActionRowBuilder<ButtonBuilder>[]);
    }

    async publishPending(client) {
        for (const menu of await menus().listPendingPublish()) await this.publish(client, menu);
    }

    async publish(client, menu: RoleMenuData) {
        try {
            const config = parseRoleMenuConfig(menu.config);
            if (!config) throw new Error('La configuración del menú no es válida.');
            const channel = await client.channels.fetch(menu.channelId).catch(() => null);
            if (!channel?.isTextBased?.() || channel.guild?.id !== menu.guildId)
                throw new Error('El canal no existe o no es de texto.');
            const payload = this.buildPayload(menu, config, channel.guild.name);
            let message: any = menu.messageId ? await channel.messages.fetch(menu.messageId).catch(() => null) : null;
            message = message?.editable ? await message.edit(payload) : await channel.send(payload);
            await menus().markPublished(menu.id, message.id);
        } catch (error) {
            Logger.warn(`[RoleMenus] No se pudo publicar el menú #${menu.id}: ${error.message}`);
            await menus().markPublishError(menu.id, error.message);
        }
    }

    private async load(interaction, menuId: number) {
        const menu = await menus().getById(menuId);
        const config = menu ? parseRoleMenuConfig(menu.config) : null;
        if (!menu || !config || menu.guildId !== interaction.guildId) {
            await interaction.reply({ content: 'Este menú ya no existe.', flags: EPHEMERAL });
            return null;
        }
        return { menu, config };
    }

    /** Aplica los cambios y responde con un resumen; los roles que el bot no puede gestionar se omiten con aviso. */
    private async applyChanges(interaction, add: string[], remove: string[]) {
        const member = interaction.member;
        const failed: string[] = [];
        for (const roleId of add)
            if (!(await autoRolesService.apply(member, roleId, 'ADD', 'Menú de roles'))) failed.push(roleId);
        for (const roleId of remove)
            if (!(await autoRolesService.apply(member, roleId, 'REMOVE', 'Menú de roles'))) failed.push(roleId);
        const done = (ids: string[]) => ids.filter((id) => !failed.includes(id)).map((id) => `<@&${id}>`);
        const lines = [
            done(add).length > 0 ? `➕ ${done(add).join(' ')}` : '',
            done(remove).length > 0 ? `➖ ${done(remove).join(' ')}` : '',
            failed.length > 0
                ? `⚠️ No pude gestionar: ${failed.map((id) => `<@&${id}>`).join(' ')} (avisa al staff: mi rol debe estar por encima).`
                : '',
        ].filter(Boolean);
        return interaction.reply({
            content: lines.join('\n') || 'Sin cambios.',
            flags: EPHEMERAL,
            allowedMentions: { parse: [] },
        });
    }

    async handleSelect(interaction, menuId: number) {
        const loaded = await this.load(interaction, menuId);
        if (!loaded) return;
        const { config } = loaded;
        const selected = interaction.values as string[];
        if (selected.length > config.maxSelect)
            return interaction.reply({ content: `Puedes elegir como máximo ${config.maxSelect}.`, flags: EPHEMERAL });
        const changes = computeSelectionChanges(
            config.items.map((item) => item.roleId),
            selected,
            new Set(interaction.member.roles.cache.keys()),
        );
        return this.applyChanges(interaction, changes.add, changes.remove);
    }

    async handleButton(interaction, menuId: number, roleId: string) {
        const loaded = await this.load(interaction, menuId);
        if (!loaded) return;
        if (!loaded.config.items.some((item) => item.roleId === roleId)) {
            return interaction.reply({ content: 'Ese rol ya no está en el menú.', flags: EPHEMERAL });
        }
        const action = toggleAction(roleId, new Set(interaction.member.roles.cache.keys()));
        return this.applyChanges(interaction, action === 'add' ? [roleId] : [], action === 'remove' ? [roleId] : []);
    }
}

export default new RoleMenuService();
