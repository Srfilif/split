/**
 * Adaptador legacy de bienvenidas/despedidas sobre el store de @split/core.
 * Conserva la API (y las validaciones) que usa welcomeService.
 */
import { PrismaWelcomeSettingsStore } from '@split/core';
import db from '../database/index.js';

let store: any = null;
const s = () => (store ??= new PrismaWelcomeSettingsStore(db.getPrisma()));

const need = (cond, msg) => {
    if (!cond) throw new Error(msg);
};
const HEX = /^#[0-9A-Fa-f]{6}$/;

function validMessage(message) {
    need(!message || message.length <= 2000, 'El mensaje no puede superar 2000 caracteres');
}
function validColor(color) {
    need(HEX.test(color ?? ''), 'Color debe estar en formato hexadecimal (#RRGGBB)');
}

export default {
    get: (guildId) => (need(guildId, 'guildId es requerido'), s().findWelcome(guildId)),
    getLeave: (guildId) => (need(guildId, 'guildId es requerido'), s().findLeave(guildId)),

    toggle(guildId, enabled) {
        need(guildId, 'guildId es requerido');
        need(typeof enabled === 'boolean', 'enabled debe ser booleano');
        return s().updateWelcome(guildId, { enabled });
    },
    setChannel(guildId, channelId) {
        need(guildId && channelId, 'guildId y channelId son requeridos');
        return s().updateWelcome(guildId, { channelId });
    },
    setMessage(guildId, message) {
        need(guildId, 'guildId es requerido');
        validMessage(message);
        return s().updateWelcome(guildId, { message });
    },
    setEmbedEnabled(guildId, embedEnabled) {
        need(guildId, 'guildId es requerido');
        need(typeof embedEnabled === 'boolean', 'embedEnabled debe ser booleano');
        return s().updateWelcome(guildId, { embedEnabled });
    },
    setEmbedColor(guildId, embedColor) {
        need(guildId, 'guildId es requerido');
        validColor(embedColor);
        return s().updateWelcome(guildId, { embedColor });
    },
    updateWelcome: (guildId, data) => (need(guildId, 'guildId es requerido'), s().updateWelcome(guildId, data)),

    toggleLeave(guildId, enabled) {
        need(guildId, 'guildId es requerido');
        need(typeof enabled === 'boolean', 'enabled debe ser booleano');
        return s().updateLeave(guildId, { enabled });
    },
    setLeaveChannel(guildId, channelId) {
        need(guildId && channelId, 'guildId y channelId son requeridos');
        return s().updateLeave(guildId, { channelId });
    },
    setLeaveMessage(guildId, message) {
        need(guildId, 'guildId es requerido');
        validMessage(message);
        return s().updateLeave(guildId, { message });
    },
    setLeaveEmbedEnabled(guildId, embedEnabled) {
        need(guildId, 'guildId es requerido');
        need(typeof embedEnabled === 'boolean', 'embedEnabled debe ser booleano');
        return s().updateLeave(guildId, { embedEnabled });
    },
    setLeaveEmbedColor(guildId, embedColor) {
        need(guildId, 'guildId es requerido');
        validColor(embedColor);
        return s().updateLeave(guildId, { embedColor });
    },
    updateLeave: (guildId, data) => (need(guildId, 'guildId es requerido'), s().updateLeave(guildId, data)),
};
