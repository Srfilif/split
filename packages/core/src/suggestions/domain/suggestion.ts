/**
 * Reglas puras de sugerencias: etiquetas de estado y permiso de revisión.
 */
export type SuggestionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export function suggestionStatusLabel(status: string): string {
    switch (status) {
        case 'PENDING':
            return '🟡 Pendiente de revisión';
        case 'APPROVED':
            return '🟢 Aprobada';
        case 'REJECTED':
            return '🔴 Rechazada';
        default:
            return status;
    }
}

export interface ReviewCheckInput {
    hasManageGuild: boolean;
    staffRoleId: string | null;
    memberRoleIds: string[] | null;
}

/** Puede revisar: ManageGuild o rol de staff. Sin miembro → false. */
export function canReviewSuggestion(input: ReviewCheckInput): boolean {
    if (input.memberRoleIds === null) return false;
    if (input.hasManageGuild) return true;
    return Boolean(input.staffRoleId && input.memberRoleIds.includes(input.staffRoleId));
}

export const SUGGESTION_MIN_LENGTH = 10;
