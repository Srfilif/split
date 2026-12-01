/**
 * Decisiones de envío: qué hacer al entrar/salir un miembro.
 * Puras respecto a Discord (reciben hechos, devuelven intenciones).
 */
import type { UseCase } from '../../shared/application/use-case.js';
import type { LeaveSettingsData, WelcomeSettingsData } from '../../settings/welcome.store.js';

export interface WelcomeDecisionInput {
    settings: WelcomeSettingsData | null;
    isBot: boolean;
    channelSendable: boolean;
}

export interface WelcomeDecision {
    send: boolean;
    channelId: string | null;
    dmTemplate: string | null;
    autoRoleId: string | null;
}

export class DecideWelcomeUseCase implements UseCase<WelcomeDecisionInput, WelcomeDecision> {
    public async execute(input: WelcomeDecisionInput): Promise<WelcomeDecision> {
        if (input.isBot) return { send: false, channelId: null, dmTemplate: null, autoRoleId: null };
        const settings = input.settings;
        return {
            send: Boolean(settings?.enabled && settings.channelId && input.channelSendable),
            channelId: settings?.channelId ?? null,
            dmTemplate: settings?.dmEnabled && settings.dmMessage ? settings.dmMessage : null,
            autoRoleId: settings?.autoRoleId ?? null,
        };
    }
}

export interface LeaveDecisionInput {
    settings: LeaveSettingsData | null;
    isBot: boolean;
    channelSendable: boolean;
}

export interface LeaveDecision {
    send: boolean;
    channelId: string | null;
}

export class DecideLeaveUseCase implements UseCase<LeaveDecisionInput, LeaveDecision> {
    public async execute(input: LeaveDecisionInput): Promise<LeaveDecision> {
        if (input.isBot) return { send: false, channelId: null };
        const settings = input.settings;
        const send = Boolean(settings?.enabled && settings.channelId && input.channelSendable);
        return { send, channelId: send ? (settings?.channelId ?? null) : null };
    }
}
