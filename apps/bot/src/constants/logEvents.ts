/**
 * Alias legacy: los eventos del logger viven en @split/core.
 * @deprecated usar `LOG_EVENTS` / `EVENT_MAP` de @split/core.
 */
import * as core from '@split/core';

export default {
    LOG_EVENTS: core.LOG_EVENTS,
    VALID_EVENTS: core.VALID_EVENTS,
    EVENT_MAP: core.EVENT_MAP,
    CATEGORY_COLORS: core.CATEGORY_COLORS,
};
