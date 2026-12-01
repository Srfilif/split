/**
 * Verificación de miembros: panel con botón, captcha en imagen, pregunta o verificación directa.
 * Da el rol de verificado, quita el de no verificado y expulsa a quien no se verifique a tiempo
 * (solo a quien recibió el rol de no verificado al entrar: nunca a los miembros antiguos).
 * customIds: ver:start · ver:code · ver:codemodal · ver:answer
 */
import {
    ActionRowBuilder,
    AttachmentBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    MessageFlags,
    ModalBuilder,
    PermissionFlagsBits,
    TextInputBuilder,
    TextInputStyle,
} from 'discord.js';
import {
    ChallengeTracker,
    PrismaVerificationStore,
    daysUntilEligible,
    generateCaptchaCode,
    matchesAnswer,
} from '@split/core';
import type { VerificationData } from '@split/core';
import { parseVerificationConfig } from '@split/contracts';
import type { VerificationConfig } from '@split/contracts';
import db from '../database/index.js';
import Logger from '../utils/logger.js';
import { renderCaptcha } from '../utils/captchaImage.js';
import { appendRows, buildTemplatedPayload } from '../utils/messageTemplate.js';

let store: PrismaVerificationStore | null = null;
const settings = () => (store ??= new PrismaVerificationStore(db.getPrisma()));

const EPHEMERAL = MessageFlags.Ephemeral;
const PUBLISH_SWEEP_MS = 10_000;
const KICK_SWEEP_MS = 60_000;
const MAX_KICKS_PER_SWEEP = 20;

class VerificationService {
    private readonly challenges = new ChallengeTracker();
    private publishTimer: ReturnType<typeof setInterval> | null = null;
    private kickTimer: ReturnType<typeof setInterval> | null = null;

    start(client) {
        if (this.publishTimer) return;
        this.publishTimer = setInterval(() => {
            void this.publishPending(client).catch((error) => Logger.warn(`[Verification] publicar: ${error.message}`));
        }, PUBLISH_SWEEP_MS);
        this.kickTimer = setInterval(() => {
            void this.kickUnverified(client).catch((error) => Logger.warn(`[Verification] expulsar: ${error.message}`));
        }, KICK_SWEEP_MS);
        this.publishTimer.unref();
        this.kickTimer.unref();
    }

    stop() {
        if (this.publishTimer) clearInterval(this.publishTimer);
        if (this.kickTimer) clearInterval(this.kickTimer);
        this.publishTimer = this.kickTimer = null;
    }

    private async load(guildId: string): Promise<VerificationConfig | null> {
        const data = await settings().get(guildId);
        return data ? parseVerificationConfig(data.config) : null;
    }

    // ── Panel ────────────────────────────────────

    buildPanel(config: VerificationConfig, guildName: string) {
        const resolve = (text: string) => text.replace(/\{server\.name\}/g, guildName);
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId('ver:start')
                .setLabel(config.buttonLabel)
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅'),
        );
        return appendRows(buildTemplatedPayload(config.panelMessage, resolve), [row]);
    }

    async publishPending(client) {
        for (const data of await settings().listPendingPublish()) await this.publish(client, data);
    }

    async publish(client, data: VerificationData) {
        const config = parseVerificationConfig(data.config);
        try {
            if (!config.panelChannelId) throw new Error('Elige un canal para el panel.');
            const channel = await client.channels.fetch(config.panelChannelId).catch(() => null);
            if (!channel?.isTextBased?.() || channel.guild?.id !== data.guildId)
                throw new Error('El canal del panel no existe o no es de texto.');
            const payload = this.buildPanel(config, channel.guild.name);
            let message: any = data.messageId ? await channel.messages.fetch(data.messageId).catch(() => null) : null;
            message = message?.editable ? await message.edit(payload) : await channel.send(payload);
            await settings().markPublished(data.guildId, message.id);
            Logger.info(`[Verification] Panel publicado en ${data.guildId}`);
        } catch (error) {
            Logger.warn(`[Verification] No se pudo publicar el panel de ${data.guildId}: ${error.message}`);
            await settings().markPublishError(data.guildId, error.message);
        }
    }

    // ── Entrada de miembros ──────────────────────

    /** Al entrar: rol de no verificado (si está configurado). */
    async handleJoin(member) {
        const config = await this.load(member.guild.id);
        if (!config?.enabled || !config.unverifiedRoleId) return;
        await member.roles
            .add(config.unverifiedRoleId, 'Verificación pendiente')
            .catch((error) => Logger.warn(`[Verification] No se pudo dar el rol de no verificado: ${error.message}`));
    }

    // ── Flujo de verificación ────────────────────

    private key(interaction): string {
        return `${interaction.guildId}:${interaction.user.id}`;
    }

    async handleStart(interaction) {
        const config = await this.load(interaction.guildId);
        if (!config?.enabled || !config.verifiedRoleId) {
            return interaction.reply({ content: 'La verificación no está activa en este servidor.', flags: EPHEMERAL });
        }
        const member = interaction.member;
        if (member.roles.cache.has(config.verifiedRoleId)) {
            return interaction.reply({ content: 'Ya estás verificado. 🎉', flags: EPHEMERAL });
        }
        const wait = daysUntilEligible(interaction.user.createdAt, config.minAccountAgeDays, new Date());
        if (wait > 0) {
            return interaction.reply({
                content: `Tu cuenta de Discord es demasiado nueva. Podrás verificarte en ${wait} ${wait === 1 ? 'día' : 'días'}.`,
                flags: EPHEMERAL,
            });
        }

        if (config.mode === 'BUTTON') return this.grant(interaction, member, config);

        const key = this.key(interaction);
        const active = this.challenges.peek(key);
        if (active && active.attempts >= config.maxAttempts) {
            return interaction.reply({
                content: 'Demasiados intentos fallidos. Espera unos minutos y vuelve a intentarlo.',
                flags: EPHEMERAL,
            });
        }

        if (config.mode === 'QUESTION') {
            if (!active) this.challenges.create(key, 'question');
            return interaction.showModal(this.questionModal(config));
        }

        // CAPTCHA: se reutiliza el mismo código mientras siga vigente (no se puede esquivar el límite de intentos).
        const code = active?.code ?? generateCaptchaCode(5);
        if (!active) this.challenges.create(key, code);
        const image = new AttachmentBuilder(await renderCaptcha(code), { name: 'captcha.png' });
        return interaction.reply({
            content: 'Escribe el código de la imagen para verificarte (válido 5 minutos).',
            files: [image],
            flags: EPHEMERAL,
            components: [
                new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder()
                        .setCustomId('ver:code')
                        .setLabel('Introducir código')
                        .setStyle(ButtonStyle.Primary),
                ),
            ],
        });
    }

    questionModal(config: VerificationConfig) {
        return new ModalBuilder()
            .setCustomId('ver:answer')
            .setTitle('Verificación')
            .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder()
                        .setCustomId('answer')
                        .setLabel(config.question.slice(0, 45) || 'Respuesta')
                        .setPlaceholder(config.question.length > 45 ? config.question.slice(0, 100) : 'Tu respuesta')
                        .setStyle(TextInputStyle.Short)
                        .setRequired(true)
                        .setMaxLength(100),
                ),
            );
    }

    async handleCodeButton(interaction) {
        if (!this.challenges.has(this.key(interaction))) {
            return interaction.reply({
                content: 'El código caducó. Pulsa de nuevo el botón de verificación.',
                flags: EPHEMERAL,
            });
        }
        return interaction.showModal(
            new ModalBuilder()
                .setCustomId('ver:codemodal')
                .setTitle('Código de verificación')
                .addComponents(
                    new ActionRowBuilder<TextInputBuilder>().addComponents(
                        new TextInputBuilder()
                            .setCustomId('code')
                            .setLabel('Código de la imagen')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true)
                            .setMaxLength(10),
                    ),
                ),
        );
    }

    /** Modal de código captcha o de pregunta: comprueba, cuenta intentos y verifica. */
    async handleAnswer(interaction, kind: 'code' | 'answer') {
        const config = await this.load(interaction.guildId);
        if (!config?.enabled || !config.verifiedRoleId) {
            return interaction.reply({ content: 'La verificación no está activa en este servidor.', flags: EPHEMERAL });
        }
        const given = interaction.fields.getTextInputValue(kind);
        const result = this.challenges.attempt(this.key(interaction), given, config.maxAttempts, (value, expected) =>
            kind === 'code' ? value.trim().toUpperCase() === expected : matchesAnswer(value, config.answers),
        );
        if (result.ok) return this.grant(interaction, interaction.member, config);

        const messages = {
            NO_CHALLENGE: 'El reto caducó. Pulsa de nuevo el botón de verificación.',
            EXPIRED: 'El reto caducó. Pulsa de nuevo el botón de verificación.',
            LOCKED: 'Demasiados intentos fallidos. Espera unos minutos y vuelve a intentarlo.',
            WRONG: `Respuesta incorrecta. Te quedan ${result.attemptsLeft} ${result.attemptsLeft === 1 ? 'intento' : 'intentos'}.`,
        } as const;
        return interaction.reply({ content: messages[result.reason], flags: EPHEMERAL });
    }

    async grant(interaction, member, config: VerificationConfig) {
        try {
            await member.roles.add(config.verifiedRoleId, 'Verificación completada');
            if (config.unverifiedRoleId)
                await member.roles.remove(config.unverifiedRoleId, 'Verificación completada').catch(() => undefined);
        } catch (error) {
            Logger.warn(`[Verification] No se pudo dar el rol de verificado: ${error.message}`);
            return interaction.reply({
                content:
                    'No pude darte el rol. Avisa al staff: mi rol debe estar por encima del rol de verificado y tener permiso para gestionar roles.',
                flags: EPHEMERAL,
            });
        }
        this.challenges.clear(this.key(interaction));
        await this.log(interaction.guild, config, interaction.user);
        return interaction.reply({ content: '✅ ¡Listo, ya estás verificado! Bienvenido.', flags: EPHEMERAL });
    }

    async log(guild, config: VerificationConfig, user) {
        if (!config.logChannelId) return;
        const channel = guild.channels.cache.get(config.logChannelId);
        if (!channel?.isTextBased()) return;
        const embed = new EmbedBuilder()
            .setColor(0x34d399)
            .setTitle('Miembro verificado')
            .setDescription(`${user} (\`${user.id}\`)`)
            .setTimestamp();
        await channel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => undefined);
    }

    // ── Expulsión por inactividad ────────────────

    /** Expulsa a quien lleva más de `kickAfterMinutes` con el rol de no verificado y sin el de verificado. */
    async kickUnverified(client) {
        for (const data of await settings().listAll()) {
            const config = parseVerificationConfig(data.config);
            if (!config.enabled || config.kickAfterMinutes <= 0 || !config.unverifiedRoleId || !config.verifiedRoleId)
                continue;
            const guild = client.guilds.cache.get(data.guildId);
            if (!guild?.members.me?.permissions.has(PermissionFlagsBits.KickMembers)) continue;

            const limit = Date.now() - config.kickAfterMinutes * 60_000;
            let kicked = 0;
            const members = await guild.members.fetch().catch(() => null);
            for (const member of members?.values() ?? []) {
                if (kicked >= MAX_KICKS_PER_SWEEP) break;
                if (member.user.bot || !member.kickable) continue;
                if (!member.roles.cache.has(config.unverifiedRoleId) || member.roles.cache.has(config.verifiedRoleId))
                    continue;
                if ((member.joinedTimestamp ?? Date.now()) > limit) continue;
                await member
                    .send(
                        `Fuiste expulsado de **${guild.name}** por no verificarte a tiempo. Puedes volver a entrar y verificarte.`,
                    )
                    .catch(() => undefined);
                await member.kick(`No se verificó en ${config.kickAfterMinutes} minutos`).then(
                    () => kicked++,
                    (error) => Logger.warn(`[Verification] No se pudo expulsar a ${member.id}: ${error.message}`),
                );
            }
            if (kicked > 0) Logger.info(`[Verification] ${kicked} miembros sin verificar expulsados de ${guild.name}`);
        }
    }
}

export default new VerificationService();
