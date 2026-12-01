/**
 * Panel de tickets: configuración completa de un panel (mensaje, botones, modal, categorías, mensajes).
 * Se guarda como JSON en `ticket_panels.config`; el bot, la API y el dashboard comparten este esquema.
 */
import { z } from 'zod';
import { messageTemplateSchema } from './message-template.js';
import { snowflakeSchema } from './primitives.js';

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const httpUrl = z
    .string()
    .trim()
    .max(500)
    .regex(/^(https?:\/\/\S+|\{[\w.]+\}\S*)$/i);

export const TICKET_LIMITS = {
    panelName: 100,
    supportRoles: 10,
    buttons: 5,
    questions: 5,
    messageContent: 2000,
    embedDescription: 4096,
    channelName: 100,
    maxPerMember: 10,
    maxPanels: 10,
    statusMessage: 2000,
} as const;

/** Mensaje configurable (panel o bienvenida del ticket): texto, embed y plantilla (botones/Components V2). */
export const ticketMessageSchema = z.object({
    message: z.string().max(TICKET_LIMITS.embedDescription).default(''),
    embedEnabled: z.boolean().default(true),
    embedColor: hex.default('#7C5CFF'),
    embedTitle: z.string().max(256).default(''),
    embedImageUrl: httpUrl.nullish(),
    embedThumbnailUrl: httpUrl.nullish(),
    embedFooter: z.string().max(256).default(''),
    template: messageTemplateSchema.nullish(),
});
export type TicketMessage = z.infer<typeof ticketMessageSchema>;

export const BUTTON_STYLES = ['primary', 'secondary', 'success', 'danger'] as const;
export const QUESTION_STYLES = ['short', 'paragraph'] as const;

/** Botón del panel; abre un ticket del panel indicado (null = este panel). */
export const ticketButtonSchema = z.object({
    label: z.string().trim().min(1).max(80),
    emoji: z.string().trim().max(64).nullish(),
    style: z.enum(BUTTON_STYLES).default('primary'),
    targetPanelId: z.number().int().positive().nullish(),
});
export type TicketButton = z.infer<typeof ticketButtonSchema>;

/** Pregunta del modal que se muestra al abrir un ticket. */
export const ticketQuestionSchema = z.object({
    label: z.string().trim().min(1).max(45),
    placeholder: z.string().trim().max(100).nullish(),
    style: z.enum(QUESTION_STYLES).default('paragraph'),
    required: z.boolean().default(true),
    minLength: z.number().int().min(0).max(4000).nullish(),
    maxLength: z.number().int().min(1).max(4000).nullish(),
});
export type TicketQuestion = z.infer<typeof ticketQuestionSchema>;

/** Textos de los eventos del ticket. Aceptan {user.mention}, {user.name}, {panel.name}, {ticket.number}, {staff.mention}, {reason}. */
export const ticketTextsSchema = z.object({
    open: z.string().max(TICKET_LIMITS.statusMessage).default(''),
    claim: z.string().max(TICKET_LIMITS.statusMessage).default('{staff.mention} se encargará de este ticket.'),
    closeConfirm: z.string().max(TICKET_LIMITS.statusMessage).default('¿Seguro que quieres cerrar este ticket?'),
    close: z.string().max(TICKET_LIMITS.statusMessage).default('Ticket cerrado por {staff.mention}. Motivo: {reason}'),
    control: z.string().max(TICKET_LIMITS.statusMessage).default('Controles del equipo de soporte.'),
    delete: z.string().max(TICKET_LIMITS.statusMessage).default('Este ticket se eliminará en unos segundos.'),
});
export type TicketTexts = z.infer<typeof ticketTextsSchema>;
const DEFAULT_TEXTS: TicketTexts = ticketTextsSchema.parse({});

export const DEFAULT_PANEL_MESSAGE: TicketMessage = ticketMessageSchema.parse({
    message:
        'Haz clic en el botón de abajo para crear un ticket de soporte.\nNuestro equipo te asistirá lo antes posible.',
    embedTitle: '{panel.name}',
});
export const DEFAULT_WELCOME_MESSAGE: TicketMessage = ticketMessageSchema.parse({
    message:
        '¡Gracias por crear un ticket!\nPor favor describe tu problema en detalle y nuestro equipo de soporte estará contigo en breve.',
    embedTitle: 'Ticket creado',
});

export const ticketPanelConfigSchema = z.object({
    supportRoleIds: z.array(snowflakeSchema).max(TICKET_LIMITS.supportRoles).default([]),
    panelMessage: ticketMessageSchema.default(DEFAULT_PANEL_MESSAGE),
    buttons: z
        .array(ticketButtonSchema)
        .min(1)
        .max(TICKET_LIMITS.buttons)
        .default([{ label: 'Abrir ticket', emoji: '🎫', style: 'primary', targetPanelId: null }]),
    questions: z.array(ticketQuestionSchema).max(TICKET_LIMITS.questions).default([]),
    openCategoryId: snowflakeSchema.nullish(),
    closedCategoryId: snowflakeSchema.nullish(),
    channelName: z.string().trim().min(1).max(TICKET_LIMITS.channelName).default('ticket-{number}'),
    maxPerMember: z.number().int().min(1).max(TICKET_LIMITS.maxPerMember).default(1),
    welcome: ticketMessageSchema.default(DEFAULT_WELCOME_MESSAGE),
    showCloseButton: z.boolean().default(true),
    showClaimButton: z.boolean().default(true),
    claimEnabled: z.boolean().default(true),
    confirmClose: z.boolean().default(true),
    closeOnLeave: z.boolean().default(false),
    logChannelId: snowflakeSchema.nullish(),
    transcriptChannelId: snowflakeSchema.nullish(),
    texts: ticketTextsSchema.default(DEFAULT_TEXTS),
});
export type TicketPanelConfig = z.infer<typeof ticketPanelConfigSchema>;

export const DEFAULT_PANEL_CONFIG: TicketPanelConfig = ticketPanelConfigSchema.parse({});

/** Lectura tolerante: lo que no valida vuelve a los valores por defecto. */
export function parsePanelConfig(value: unknown): TicketPanelConfig {
    const parsed = ticketPanelConfigSchema.safeParse(value ?? {});
    return parsed.success ? parsed.data : DEFAULT_PANEL_CONFIG;
}

/** Entrada para crear o editar un panel desde el dashboard. */
export const ticketPanelWriteSchema = z.object({
    name: z.string().trim().min(1).max(TICKET_LIMITS.panelName),
    channelId: snowflakeSchema,
    config: ticketPanelConfigSchema,
});
export type TicketPanelWrite = z.infer<typeof ticketPanelWriteSchema>;

export const ticketPanelSchema = z.object({
    id: z.number().int(),
    name: z.string(),
    channelId: z.string(),
    messageId: z.string().nullable(),
    publishedAt: z.string().nullable(),
    publishRequestedAt: z.string().nullable(),
    publishError: z.string().nullable(),
    openTickets: z.number().int(),
    config: z.preprocess(parsePanelConfig, ticketPanelConfigSchema),
});
export type TicketPanel = z.infer<typeof ticketPanelSchema>;

export const ticketPanelsResponseSchema = z.object({
    panels: z.array(ticketPanelSchema),
    limit: z.number().int(),
});
export type TicketPanelsResponse = z.infer<typeof ticketPanelsResponseSchema>;
