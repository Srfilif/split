/**
 * Formularios: publica en Discord los envíos que llegan por la web y resuelve las apelaciones de baneo.
 * La API guarda cada envío; aquí se recoge cada pocos segundos y se publica en el canal configurado.
 * customIds: frm:appeal:approve:<envío> · frm:appeal:reject:<envío>
 */
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    MessageFlags,
    PermissionFlagsBits,
} from 'discord.js';
import { PrismaFormStore } from '@split/core';
import type { SubmissionData } from '@split/core';
import { parseFormConfig } from '@split/contracts';
import type { FormConfig, FormType } from '@split/contracts';
import db from '../database/index.js';
import Logger from '../utils/logger.js';

let store: PrismaFormStore | null = null;
const forms = () => (store ??= new PrismaFormStore(db.getPrisma()));

const SWEEP_MS = 10_000;
const FIELD_NAME_MAX = 256;
const FIELD_VALUE_MAX = 1024;
const EMBED_TOTAL_MAX = 5500;
const EPHEMERAL = MessageFlags.Ephemeral;

type Pending = SubmissionData & { formType: string; formName: string; formConfig: Record<string, unknown> };

/** Campos del embed respetando los límites de Discord (25 campos, 6000 caracteres en total). */
export function buildFields(answers: Array<{ label: string; value: string }>): Array<{ name: string; value: string }> {
    const fields: Array<{ name: string; value: string }> = [];
    let total = 0;
    for (const answer of answers) {
        const name = answer.label.slice(0, FIELD_NAME_MAX);
        const value = (answer.value || '—').slice(0, FIELD_VALUE_MAX);
        if (fields.length >= 25 || total + name.length + value.length > EMBED_TOTAL_MAX) break;
        fields.push({ name, value });
        total += name.length + value.length;
    }
    return fields;
}

class FormService {
    private timer: ReturnType<typeof setInterval> | null = null;

    start(client) {
        if (this.timer) return;
        this.timer = setInterval(() => {
            void this.publishPending(client).catch((error) => Logger.warn(`[Forms] barrido: ${error.message}`));
        }, SWEEP_MS);
        this.timer.unref();
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    async publishPending(client) {
        const pending = await forms().listPendingPosts();
        for (const submission of pending) await this.publish(client, submission);
    }

    buildMessage(submission: Pending, config: FormConfig) {
        const isAppeal = submission.formType === 'BAN_APPEAL';
        const embed = new EmbedBuilder()
            .setColor(isAppeal ? 0xfbbf24 : 0x7c5cff)
            .setTitle(isAppeal ? `Apelación de baneo · ${submission.formName}` : submission.formName)
            .addFields(buildFields(submission.answers))
            .setFooter({ text: `Envío #${submission.id}` })
            .setTimestamp(submission.createdAt);
        // Los envíos anónimos ocultan quién responde; en las apelaciones los revisores necesitan saberlo.
        if (submission.userId && (isAppeal || !config.publication.anonymous)) {
            embed.setAuthor({ name: submission.username ?? submission.userId });
            embed.setDescription(`<@${submission.userId}> (\`${submission.userId}\`)`);
        } else if (!isAppeal && config.publication.anonymous) {
            embed.setDescription('Envío anónimo');
        }

        const roles = config.publication.mentionRoleIds;
        const payload: Record<string, unknown> = {
            content: roles.length > 0 ? roles.map((id) => `<@&${id}>`).join(' ') : undefined,
            embeds: [embed],
            allowedMentions: { roles, users: [] },
        };
        if (isAppeal) {
            payload.components = [
                new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`frm:appeal:approve:${submission.id}`)
                        .setLabel('Aprobar')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId(`frm:appeal:reject:${submission.id}`)
                        .setLabel('Rechazar')
                        .setStyle(ButtonStyle.Danger),
                ),
            ];
        }
        return payload;
    }

    async publish(client, submission: Pending) {
        try {
            const config = parseFormConfig(submission.formConfig, submission.formType as FormType);
            const channelId = config.publication.channelId;
            if (!channelId) throw new Error('El formulario no tiene canal de envíos.');
            const channel = await client.channels.fetch(channelId).catch(() => null);
            if (!channel?.isTextBased?.() || channel.guild?.id !== submission.guildId) {
                throw new Error('El canal de envíos no existe o no es de texto.');
            }
            const message = await channel.send(this.buildMessage(submission, config));
            await forms().markPosted(submission.id, channel.id, message.id);

            for (const emoji of config.publication.reactions) await message.react(emoji).catch(() => undefined);
            if (config.publication.thread) {
                await message
                    .startThread({ name: `Envío #${submission.id}`.slice(0, 100) })
                    .catch((error) => Logger.debug(`[Forms] No se pudo crear el hilo: ${error.message}`));
            }
        } catch (error) {
            Logger.warn(`[Forms] No se pudo publicar el envío #${submission.id}: ${error.message}`);
            await forms().markPostError(submission.id, error.message);
        }
    }

    // ── Apelaciones de baneo ─────────────────────

    /** Botón Aprobar/Rechazar de una apelación. */
    async handleAppeal(interaction, action: 'approve' | 'reject', submissionId: number) {
        const submission = await forms().getSubmission(submissionId);
        const form = submission ? await forms().getPublic(submission.formId) : null;
        if (!submission || !form || submission.guildId !== interaction.guildId) {
            return interaction.reply({ content: 'Esta apelación ya no existe.', flags: EPHEMERAL });
        }
        const config = parseFormConfig(form.config, 'BAN_APPEAL');
        const isReviewer =
            interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers) ||
            interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ||
            (interaction.member?.roles?.cache ?? new Map()).some?.((_, roleId) =>
                config.permissions.managerRoleIds.includes(roleId),
            );
        if (!isReviewer) {
            return interaction.reply({ content: 'No tienes permiso para resolver apelaciones.', flags: EPHEMERAL });
        }
        if (submission.status !== 'PENDING' || !submission.userId) {
            return interaction.reply({ content: 'Esta apelación ya fue resuelta.', flags: EPHEMERAL });
        }

        const approved = action === 'approve';
        if (approved) {
            try {
                await interaction.guild.members.unban(
                    submission.userId,
                    `Apelación #${submission.id} aprobada por ${interaction.user.tag}`,
                );
            } catch (error) {
                Logger.warn(`[Forms] No se pudo desbanear a ${submission.userId}: ${error.message}`);
                return interaction.reply({
                    content:
                        'No pude desbanear a este usuario (¿ya no está baneado o me falta el permiso Banear miembros?).',
                    flags: EPHEMERAL,
                });
            }
        }
        const resolved = await forms().resolveAppeal(
            submission.id,
            approved ? 'APPROVED' : 'REJECTED',
            interaction.user.id,
        );
        if (!resolved) return interaction.reply({ content: 'Esta apelación ya fue resuelta.', flags: EPHEMERAL });

        const original = interaction.message.embeds[0];
        const embed = original ? EmbedBuilder.from(original) : new EmbedBuilder();
        embed
            .setColor(approved ? 0x34d399 : 0xf87171)
            .addFields({ name: approved ? 'Aprobada' : 'Rechazada', value: `Por ${interaction.user}` });
        await interaction.update({ embeds: [embed], components: [], allowedMentions: { users: [] } });

        interaction.client.users
            .fetch(submission.userId)
            .then((user) =>
                user.send(
                    approved
                        ? `Tu apelación en **${interaction.guild.name}** fue aprobada: se levantó tu baneo.`
                        : `Tu apelación en **${interaction.guild.name}** fue rechazada.`,
                ),
            )
            .catch(() => undefined);
        Logger.info(
            `[Forms] Apelación #${submission.id} ${approved ? 'aprobada' : 'rechazada'} por ${interaction.user.tag}`,
        );
    }
}

export default new FormService();
