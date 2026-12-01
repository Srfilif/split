/**
 * Fachada de utilidades: cablea los casos de uso de @split/core con el `fetch` global de Node.
 */
import { createUtilitiesModule } from '@split/core';
import type { FetchLike } from '@split/core';

let mod: ReturnType<typeof createUtilitiesModule> | null = null;

class UtilityService {
    /** Inyecta un módulo alternativo (tests). */
    useModule(custom: ReturnType<typeof createUtilitiesModule> | null) {
        mod = custom;
    }

    get core() {
        if (!mod) mod = createUtilitiesModule({ fetch: fetch as unknown as FetchLike });
        return mod;
    }
}

export default new UtilityService();
