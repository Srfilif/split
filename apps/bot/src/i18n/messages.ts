import { createTranslator } from '@split/core';
import type { Catalog, Locale } from '@split/core';

export const es: Catalog = {
    'common.error_title': 'No se pudo',
    'customcommand.created': 'Comando creado',
    'customcommand.deleted': 'Comando eliminado',
    'customcommand.list_title': 'Comandos personalizados ({count})',
    'customcommand.list_empty': 'No hay comandos. Crea uno con `/customcommand crear`.',
    'customcommand.err.INVALID_NAME': 'Nombre inválido: usa 1-32 caracteres entre a-z, 0-9, `_` o `-`.',
    'customcommand.err.RESERVED_NAME': 'Ese nombre está reservado.',
    'customcommand.err.EMPTY_RESPONSE': 'La respuesta no puede estar vacía.',
    'customcommand.err.RESPONSE_TOO_LONG': 'La respuesta supera los 2000 caracteres.',
    'customcommand.err.LIMIT_REACHED': 'Este servidor alcanzó el límite de 50 comandos personalizados.',
    'customcommand.err.ALREADY_EXISTS': 'Ya existe un comando con ese nombre.',
    'customcommand.err.NOT_FOUND': 'No existe un comando con ese nombre.',
};

export const en: Catalog = {
    'common.error_title': 'Something went wrong',
    'customcommand.created': 'Command created',
    'customcommand.deleted': 'Command deleted',
    'customcommand.list_title': 'Custom commands ({count})',
    'customcommand.list_empty': 'No commands yet. Create one with `/customcommand crear`.',
    'customcommand.err.INVALID_NAME': 'Invalid name: use 1-32 characters from a-z, 0-9, `_` or `-`.',
    'customcommand.err.RESERVED_NAME': 'That name is reserved.',
    'customcommand.err.EMPTY_RESPONSE': 'The response cannot be empty.',
    'customcommand.err.RESPONSE_TOO_LONG': 'The response is over 2000 characters.',
    'customcommand.err.LIMIT_REACHED': 'This server reached the limit of 50 custom commands.',
    'customcommand.err.ALREADY_EXISTS': 'A command with that name already exists.',
    'customcommand.err.NOT_FOUND': 'There is no command with that name.',
};

export const t = createTranslator({ es, en });
export type { Locale };
