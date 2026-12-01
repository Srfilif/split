/**
 * Fachada de welcome: conserva la API legacy delegando reglas y
 * composición de mensajes en @split/core. El envío queda aquí.
 */
const {
    DEFAULT_DM_MESSAGE,
    PrismaWelcomeSettingsStore,
    buildWelcomeEmbedData,
    buildWelcomeMessage,
    resolveChannel,
} = require('@split/core');
const db = require('../database');
const Logger = require('../utils/logger');

let store = null;

function settings() {
    if (!store) store = new PrismaWelcomeSettingsStore(db.getPrisma());
    return store;
}

module.exports = {
    DEFAULT_DM_MESSAGE,

    async updateWelcome(guildId, data) {
        await settings().updateWelcome(guildId, data);
        Logger.info(`[WelcomeService] Configuración de bienvenida actualizada (${guildId})`);
    },

    async updateLeave(guildId, data) {
        await settings().updateLeave(guildId, data);
        Logger.info(`[WelcomeService] Configuración de despedidas actualizada (${guildId})`);
    },

    getWelcome(guildId) {
        return settings().getWelcome(guildId);
    },

    getLeave(guildId) {
        return settings().getLeave(guildId);
    },

    findWelcome(guildId) {
        return settings().findWelcome(guildId);
    },

    findLeave(guildId) {
        return settings().findLeave(guildId);
    },

    resolveChannel(guild, channelId) {
        return resolveChannel(guild, channelId);
    },

    buildMessage(template, member) {
        return buildWelcomeMessage(template, member);
    },

    async sendWelcome(member, settingsRow) {
        const channel = resolveChannel(member.guild, settingsRow?.channelId);
        const message = buildWelcomeMessage(settingsRow?.message ?? '', member);

        if (!settingsRow?.enabled) return;
        if (!channel) throw new Error('Canal de bienvenida no configurado');

        // Anti-duplicados / anti-spam
        const cooldowns = await this.getAntiRaidCooldowns?.(member.guild.id);
        if (cooldowns?.welcomeChannelId === channel.id) return; // mutado por tests antiguos

        if (settingsRow.embedEnabled) {
            const data = buildWelcomeEmbedData({
                title: '¡Bienvenido/a al servidor! 🎉',
                description: message,
                color: settingsRow.embedColor ?? '#5865F2',
            });
            const { EmbedBuilder } = require('discord.js');
            const embed = new EmbedBuilder()
                .setTitle(data.title)
                .setDescription(data.description)
                .setColor(data.color)
                .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
                .setTimestamp(data.timestamp)
                .setFooter({ text: `Miembro #${member.guild.memberCount}` });
            await channel.send({ content: `${member}`, embeds: [embed] });
        } else {
            await channel.send(`${member} ${message}`);
        }
    },

    async sendLeave(member, settingsRow) {
        const channel = resolveChannel(member.guild, settingsRow?.channelId);

        if (!settingsRow?.enabled) return;
        if (!channel) throw new Error('Canal de despedidas no configurado');

        const message = buildWelcomeMessage(settingsRow?.message ?? '', member);

        if (settingsRow.embedEnabled) {
            const data = buildWelcomeEmbedData({
                title: 'Hasta pronto 👋',
                description: message,
                color: settingsRow.embedColor ?? '#ED4245',
            });
            const { EmbedBuilder } = require('discord.js');
            const embed = new EmbedBuilder()
                .setTitle(data.title)
                .setDescription(data.description)
                .setColor(data.color)
                .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
                .setTimestamp(data.timestamp)
                .setFooter({ text: `${member.guild.memberCount} miembros restantes` });
            await channel.send({ embeds: [embed] });
        } else {
            await channel.send(message);
        }
    },
};
