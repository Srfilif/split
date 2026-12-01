/**
 * Reglas puras de la voz temporal.
 */
export const MAX_CHANNEL_NAME_LENGTH = 100;
export const MAX_TEMPLATE_LENGTH = 80;
export const DEFAULT_NAME_TEMPLATE = 'Sala de {user}';

/** Sustituye {user} y recorta al máximo que admite Discord. */
export function renderChannelName(template: string, username: string): string {
    const rendered = template.replace(/\{user\}/g, username).trim();
    const name = (rendered || username).slice(0, MAX_CHANNEL_NAME_LENGTH);
    return name.length > 0 ? name : 'Sala';
}

export function isValidTemplate(template: string): boolean {
    const trimmed = template.trim();
    return trimmed.length > 0 && trimmed.length <= MAX_TEMPLATE_LENGTH;
}

export type VoiceDecision =
    | { kind: 'create'; name: string; categoryId: string | null; ownerId: string }
    | { kind: 'delete'; channelId: string }
    | { kind: 'none' };

/**
 * Decide qué hacer ante un cambio de canal de voz.
 * - Entrar al canal trigger → crear sala.
 * - Salir de una sala temporal que quedó vacía → borrarla.
 */
export function decideVoiceAction(input: {
    userId: string;
    username: string;
    triggerChannelId: string | null;
    categoryId: string | null;
    nameTemplate: string;
    afterChannelId: string | null;
    beforeChannelId: string | null;
    beforeIsTemporary: boolean;
    beforeMemberCount: number;
}): VoiceDecision[] {
    const decisions: VoiceDecision[] = [];
    if (input.afterChannelId && input.triggerChannelId && input.afterChannelId === input.triggerChannelId) {
        decisions.push({
            kind: 'create',
            name: renderChannelName(input.nameTemplate, input.username),
            categoryId: input.categoryId,
            ownerId: input.userId,
        });
    }
    const leftChannel = input.beforeChannelId && input.beforeChannelId !== input.afterChannelId;
    if (leftChannel && input.beforeIsTemporary && input.beforeMemberCount === 0 && input.beforeChannelId) {
        decisions.push({ kind: 'delete', channelId: input.beforeChannelId });
    }
    return decisions;
}
