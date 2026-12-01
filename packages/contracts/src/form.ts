/**
 * Formularios: configuración (preguntas, acceso, disponibilidad, publicación, permisos) y envíos.
 * Se guarda como JSON en `forms.config`; bot, API y dashboard comparten este esquema.
 */
import { z } from 'zod';
import { snowflakeSchema } from './primitives.js';

export const FORM_LIMITS = {
    name: 100,
    description: 2000,
    questions: 25,
    questionLabel: 200,
    questionDescription: 500,
    options: 20,
    optionLabel: 100,
    answerShort: 500,
    answerLong: 4000,
    roles: 10,
    reactions: 5,
    closedMessage: 500,
    maxPerGuild: 25,
    cooldownMaxSeconds: 60 * 60 * 24 * 365,
} as const;

export const FORM_TYPES = ['FORM', 'BAN_APPEAL'] as const;
export type FormType = (typeof FORM_TYPES)[number];

export const QUESTION_TYPES = ['short', 'paragraph', 'choice', 'multiple'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const formQuestionSchema = z
    .object({
        /** Identificador estable de la pregunta (las respuestas se guardan contra él). */
        id: z.string().regex(/^[a-z0-9]{4,16}$/),
        type: z.enum(QUESTION_TYPES).default('short'),
        label: z.string().trim().min(1).max(FORM_LIMITS.questionLabel),
        description: z.string().trim().max(FORM_LIMITS.questionDescription).nullish(),
        required: z.boolean().default(true),
        options: z.array(z.string().trim().min(1).max(FORM_LIMITS.optionLabel)).max(FORM_LIMITS.options).default([]),
    })
    .refine((question) => !['choice', 'multiple'].includes(question.type) || question.options.length >= 2, {
        message: 'Las preguntas de opciones necesitan al menos 2 opciones',
        path: ['options'],
    });
export type FormQuestion = z.infer<typeof formQuestionSchema>;

const roleList = z.array(snowflakeSchema).max(FORM_LIMITS.roles).default([]);

export const formAccessSchema = z.object({
    /** anyone = cualquiera con el enlace; members = miembros del servidor (exige iniciar sesión). */
    mode: z.enum(['anyone', 'members']).default('anyone'),
    /** allow = solo estos roles; deny = estos roles no pueden. */
    roleMode: z.enum(['allow', 'deny']).default('allow'),
    roleIds: roleList,
    oncePerUser: z.boolean().default(false),
    /** Segundos que debe esperar antes de volver a enviar (0 = sin espera). */
    cooldownSeconds: z.number().int().min(0).max(FORM_LIMITS.cooldownMaxSeconds).default(0),
});

export const formAvailabilitySchema = z.object({
    /** Interruptor manual "Abierto ahora". */
    open: z.boolean().default(true),
    opensAt: z.string().datetime().nullish(),
    closesAt: z.string().datetime().nullish(),
    maxResponses: z.number().int().min(1).max(1_000_000).nullish(),
    closedMessage: z.string().trim().max(FORM_LIMITS.closedMessage).default(''),
});

export const formPublicationSchema = z.object({
    channelId: snowflakeSchema.nullish(),
    mentionRoleIds: roleList,
    reactions: z.array(z.string().trim().min(1).max(64)).max(FORM_LIMITS.reactions).default([]),
    thread: z.boolean().default(false),
    anonymous: z.boolean().default(false),
});

export const formPermissionsSchema = z.object({
    readerRoleIds: roleList,
    managerRoleIds: roleList,
});

export const formConfigSchema = z.object({
    description: z.string().max(FORM_LIMITS.description).default(''),
    questions: z.array(formQuestionSchema).min(1).max(FORM_LIMITS.questions),
    access: formAccessSchema.default(formAccessSchema.parse({})),
    availability: formAvailabilitySchema.default(formAvailabilitySchema.parse({})),
    publication: formPublicationSchema.default(formPublicationSchema.parse({})),
    permissions: formPermissionsSchema.default(formPermissionsSchema.parse({})),
});
export type FormConfig = z.infer<typeof formConfigSchema>;

/** Preguntas iniciales según el tipo de formulario. */
export function defaultQuestions(type: FormType): FormQuestion[] {
    if (type === 'BAN_APPEAL') {
        return [
            { id: 'motivo', type: 'paragraph', label: '¿Por qué crees que te baneamos?', required: true, options: [] },
            {
                id: 'razon',
                type: 'paragraph',
                label: '¿Por qué deberíamos levantar tu baneo?',
                required: true,
                options: [],
            },
        ];
    }
    return [{ id: 'pregunta1', type: 'short', label: 'Pregunta sin título', required: true, options: [] }];
}

export function defaultFormConfig(type: FormType): FormConfig {
    const base = formConfigSchema.parse({ questions: defaultQuestions(type) });
    // Las apelaciones exigen sesión (se identifica a quien apela) y un envío por persona.
    return type === 'BAN_APPEAL' ? { ...base, access: { ...base.access, oncePerUser: true } } : base;
}

export const formWriteSchema = z.object({
    type: z.enum(FORM_TYPES).default('FORM'),
    name: z.string().trim().min(1).max(FORM_LIMITS.name),
    config: formConfigSchema,
});
export type FormWrite = z.infer<typeof formWriteSchema>;

export const FORM_STATES = ['open', 'closed', 'scheduled', 'full'] as const;
export type FormState = (typeof FORM_STATES)[number];

export const formSchema = z.object({
    id: z.string(),
    type: z.enum(FORM_TYPES),
    name: z.string(),
    createdAt: z.string(),
    submissions: z.number().int(),
    state: z.enum(FORM_STATES),
    config: formConfigSchema,
});
export type Form = z.infer<typeof formSchema>;

export const formsResponseSchema = z.object({ forms: z.array(formSchema), limit: z.number().int() });
export type FormsResponse = z.infer<typeof formsResponseSchema>;

/** Respuesta de una pregunta: texto, o lista de opciones para `multiple`. */
export const answerValueSchema = z.union([z.string(), z.array(z.string())]);
export type AnswerValue = z.infer<typeof answerValueSchema>;

export const formSubmitBodySchema = z.object({
    answers: z.record(z.string(), answerValueSchema),
    /** Señuelo anti-bots: debe venir vacío. */
    website: z.string().max(200).optional(),
});
export type FormSubmitBody = z.infer<typeof formSubmitBodySchema>;

/** Lo que ve cualquier visitante del formulario público (nada de la configuración interna). */
export const publicFormSchema = z.object({
    id: z.string(),
    type: z.enum(FORM_TYPES),
    name: z.string(),
    description: z.string(),
    guild: z.object({ id: z.string(), name: z.string(), icon: z.string().nullable() }),
    questions: z.array(
        z.object({
            id: z.string(),
            type: z.enum(QUESTION_TYPES),
            label: z.string(),
            description: z.string().nullable(),
            required: z.boolean(),
            options: z.array(z.string()),
        }),
    ),
    state: z.enum(FORM_STATES),
    closedMessage: z.string(),
    /** Exige iniciar sesión con Discord para enviar. */
    requiresLogin: z.boolean(),
    anonymous: z.boolean(),
    viewer: z.object({ id: z.string(), username: z.string(), avatar: z.string().nullable() }).nullable(),
});
export type PublicForm = z.infer<typeof publicFormSchema>;

export const FORM_SUBMIT_ERRORS = [
    'CLOSED',
    'LOGIN_REQUIRED',
    'NOT_MEMBER',
    'ROLE_NOT_ALLOWED',
    'ALREADY_SUBMITTED',
    'COOLDOWN',
    'NOT_BANNED',
    'INVALID_ANSWERS',
    'RATE_LIMITED',
] as const;
export type FormSubmitError = (typeof FORM_SUBMIT_ERRORS)[number];

export const submissionStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);

export const formSubmissionSchema = z.object({
    id: z.number().int(),
    userId: z.string().nullable(),
    username: z.string().nullable(),
    answers: z.array(z.object({ label: z.string(), value: z.string() })),
    status: submissionStatusSchema.nullable(),
    createdAt: z.string(),
    posted: z.boolean(),
    postError: z.string().nullable(),
});
export type FormSubmission = z.infer<typeof formSubmissionSchema>;

export const formSubmissionsResponseSchema = z.object({
    submissions: z.array(formSubmissionSchema),
    total: z.number().int(),
});
export type FormSubmissionsResponse = z.infer<typeof formSubmissionsResponseSchema>;

/** Lectura tolerante de la configuración guardada. */
export function parseFormConfig(value: unknown, type: FormType = 'FORM'): FormConfig {
    const parsed = formConfigSchema.safeParse(value ?? {});
    return parsed.success ? parsed.data : defaultFormConfig(type);
}
