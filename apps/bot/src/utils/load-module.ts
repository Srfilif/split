import path from 'path';

/** Carga dinámica de comandos/eventos (hot reload incluido). Soporta `export default` y CJS. */
export function loadModule<T = any>(file: string): T {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- carga dinámica (hot reload)
    const mod = require(file);
    return (mod && mod.default ? mod.default : mod) as T;
}

/** Archivos cargables: .js (dist) o .ts (tsx en dev); excluye tipos y mapas. */
export function isModuleFile(file: string): boolean {
    return (
        /\.(js|ts)$/.test(file) &&
        !file.endsWith('.d.ts') &&
        path.basename(file) !== 'index.ts' &&
        path.basename(file) !== 'index.js'
    );
}
