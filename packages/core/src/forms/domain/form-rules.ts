/**
 * Reglas puras de formularios: estado según disponibilidad, control de acceso y validación de respuestas.
 * Usan tipos estructurales para no depender de @split/contracts.
 */
export interface RuleQuestion {
    id: string;
    type: 'short' | 'paragraph' | 'choice' | 'multiple';
    label: string;
    required: boolean;
    options: readonly string[];
}

export interface RuleAvailability {
    open: boolean;
    opensAt?: string | null;
    closesAt?: string | null;
    maxResponses?: number | null;
}

export type FormStateValue = 'open' | 'closed' | 'scheduled' | 'full';

/** Estado actual: el interruptor manual manda; después la ventana de fechas y el límite de respuestas. */
export function computeFormState(availability: RuleAvailability, submissions: number, now: Date): FormStateValue {
    if (!availability.open) return 'closed';
    const t = now.getTime();
    if (availability.opensAt && new Date(availability.opensAt).getTime() > t) return 'scheduled';
    if (availability.closesAt && new Date(availability.closesAt).getTime() <= t) return 'closed';
    if (availability.maxResponses && submissions >= availability.maxResponses) return 'full';
    return 'open';
}

export interface RuleAccess {
    mode: 'anyone' | 'members';
    roleMode: 'allow' | 'deny';
    roleIds: readonly string[];
    oncePerUser: boolean;
    cooldownSeconds: number;
}

export interface Viewer {
    id: string;
    /** El usuario es miembro del servidor (null = no se pudo comprobar). */
    isMember: boolean | null;
    roleIds: readonly string[];
}

export type AccessError = 'LOGIN_REQUIRED' | 'NOT_MEMBER' | 'ROLE_NOT_ALLOWED' | 'ALREADY_SUBMITTED' | 'COOLDOWN';

/** Si hace falta saber quién es el usuario para aplicar las reglas del formulario. */
export function requiresLogin(access: RuleAccess, isBanAppeal: boolean): boolean {
    return (
        isBanAppeal ||
        access.mode === 'members' ||
        access.oncePerUser ||
        access.cooldownSeconds > 0 ||
        access.roleIds.length > 0
    );
}

/**
 * Comprueba si el visitante puede enviar. `last` es su envío anterior (si lo hay).
 * Las apelaciones de baneo no exigen ser miembro (el baneado no lo es); se verifican aparte.
 */
export function checkAccess(
    access: RuleAccess,
    viewer: Viewer | null,
    last: { count: number; lastAt: Date } | null,
    now: Date,
    isBanAppeal = false,
): AccessError | null {
    if (requiresLogin(access, isBanAppeal) && !viewer) return 'LOGIN_REQUIRED';
    if (!viewer) return null;

    if (!isBanAppeal) {
        if (access.mode === 'members' && viewer.isMember !== true) return 'NOT_MEMBER';
        if (access.roleIds.length > 0) {
            const has = viewer.roleIds.some((roleId) => access.roleIds.includes(roleId));
            if (access.roleMode === 'allow' && !has) return 'ROLE_NOT_ALLOWED';
            if (access.roleMode === 'deny' && has) return 'ROLE_NOT_ALLOWED';
        }
    }
    if (last) {
        if (access.oncePerUser && last.count > 0) return 'ALREADY_SUBMITTED';
        if (access.cooldownSeconds > 0 && now.getTime() - last.lastAt.getTime() < access.cooldownSeconds * 1000)
            return 'COOLDOWN';
    }
    return null;
}

export interface NormalizedAnswer {
    questionId: string;
    label: string;
    value: string;
}

export type ValidateResult =
    { ok: true; answers: NormalizedAnswer[] } | { ok: false; errors: Array<{ questionId: string; message: string }> };

const MAX_SHORT = 500;
const MAX_LONG = 4000;

/** Valida y normaliza las respuestas contra las preguntas. Los ids desconocidos se ignoran. */
export function validateAnswers(
    questions: readonly RuleQuestion[],
    raw: Record<string, string | readonly string[]>,
): ValidateResult {
    const errors: Array<{ questionId: string; message: string }> = [];
    const answers: NormalizedAnswer[] = [];

    for (const question of questions) {
        const value = raw[question.id];
        const fail = (message: string): void => void errors.push({ questionId: question.id, message });

        if (question.type === 'multiple') {
            const picked = Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];
            if (picked.some((item) => !question.options.includes(item))) fail('Opción no válida');
            else if (question.required && picked.length === 0) fail('Esta pregunta es obligatoria');
            else if (picked.length > 0)
                answers.push({ questionId: question.id, label: question.label, value: picked.join(', ') });
            continue;
        }

        const text = typeof value === 'string' ? value.trim() : '';
        if (text === '') {
            if (question.required) fail('Esta pregunta es obligatoria');
            continue;
        }
        if (question.type === 'choice' && !question.options.includes(text)) {
            fail('Opción no válida');
            continue;
        }
        const max = question.type === 'paragraph' ? MAX_LONG : MAX_SHORT;
        if (text.length > max) {
            fail(`Máximo ${max} caracteres`);
            continue;
        }
        answers.push({ questionId: question.id, label: question.label, value: text });
    }
    return errors.length > 0 ? { ok: false, errors } : { ok: true, answers };
}
