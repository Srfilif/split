import chalk from 'chalk';
import fs from 'fs';
import path from 'path';

/**
 * ═══════════════════════════════════════════════════════════════
 *  LOGGER CON NIVELES + SALIDA A ARCHIVO CON ROTACIÓN DIARIA
 * ═══════════════════════════════════════════════════════════════
 *
 * Console: nivel según LOG_LEVEL (error/warn/info/debug/silly + alias).
 * File:    logs/bot-YYYY-MM-DD.log, solo niveles FILE_MIN_LEVEL o superiores.
 *
 * Rotación: al cambiar el día se cierra el stream anterior y se abre uno
 * nuevo con la fecha del día. Los archivos de días previos se conservan.
 *
 * Variables de entorno:
 *   LOG_LEVEL        Nivel de consola (default: info)
 *   LOG_TO_FILE      "false" desactiva el archivo (default: activado)
 *   LOG_DIR          Carpeta de logs (default: logs/ en la raíz del proyecto)
 *   LOG_RETENTION_DAYS  Días de retención; 0 = infinito (default: 14)
 */

// ─────────────────────────────────────────
// NIVELES
// ─────────────────────────────────────────

const LEVELS = {
    error: { value: 0, label: 'ERROR', color: 'red' },
    warn: { value: 1, label: 'WARN', color: 'yellow' },
    info: { value: 2, label: 'INFO', color: 'cyan' },
    debug: { value: 3, label: 'DEBUG', color: 'gray' },
    silly: { value: 4, label: 'SILLY', color: 'magenta' },
};

const ALIASES = {
    err: 'error',
    wrn: 'warn',
    warning: 'warn',
    dbg: 'debug',
    dev: 'debug',
    development: 'debug',
    verbose: 'silly',
    trace: 'silly',
    prod: 'info',
    production: 'info',
    '0': 'error',
    '1': 'warn',
    '2': 'info',
    '3': 'debug',
    '4': 'silly',
    '5': 'silly',
};

const DEFAULT_LEVEL = 'info';

function resolveLevel() {
    const raw = (process.env.LOG_LEVEL ?? '').toLowerCase().trim();
    const name = LEVELS[raw] ? raw : (ALIASES[raw] ?? DEFAULT_LEVEL);
    return { name, ...LEVELS[name] };
}

const current = resolveLevel();

// ─────────────────────────────────────────
// SALIDA A ARCHIVO
// ─────────────────────────────────────────

class LogFileManager {
    enabled!: boolean;
    dir!: string;
    retentionDays!: number;
    stream!: fs.WriteStream | null;
    streamDate!: string | null;
    failed!: boolean;

    constructor() {
        this.enabled = process.env.LOG_TO_FILE !== 'false';
        this.dir = path.isAbsolute(process.env.LOG_DIR ?? '')
            ? (process.env.LOG_DIR as string)
            : path.join(process.cwd(), process.env.LOG_DIR ?? 'logs');
        this.retentionDays = parseInt(process.env.LOG_RETENTION_DAYS ?? '14', 10) || 0;
        this.stream = null;
        this.streamDate = null;
        this.failed = false; // evita loggear el fallo de escritura en bucle
    }

    /** Fecha local YYYY-MM-DD para el nombre del archivo. */
    _today() {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

    _filePath(date) {
        return path.join(this.dir, `bot-${date}.log`);
    }

    /**
     * Rota si cambió el día. Devuelve el stream activo o null si el archivo está desactivado.
     */
    getStream() {
        if (!this.enabled) return null;

        const today = this._today();

        if (this.stream && this.streamDate === today) {
            return this.stream;
        }

        // Rotación: cerrar stream del día anterior
        this._closeStream();

        try {
            fs.mkdirSync(this.dir, { recursive: true });
            this.stream = fs.createWriteStream(this._filePath(today), { flags: 'a' });
            this.streamDate = today;
            this.stream.on('error', (err) => {
                if (!this.failed) {
                    this.failed = true;
                    console.error(`[Logger] No se pudo escribir en el archivo de logs: ${err.message}`);
                }
            });
            return this.stream;
        } catch (err) {
            if (!this.failed) {
                this.failed = true;
                console.error(`[Logger] No se pudo abrir el archivo de logs: ${err.message}`);
            }
            this.stream = null;
            return null;
        }
    }

    _closeStream() {
        if (this.stream) {
            try {
                this.stream.end();
            } catch (_) {
                /* noop */
            }
            this.stream = null;
            this.streamDate = null;
        }
    }

    /** Escribe una línea (sin colores) al archivo del día actual. */
    write(line) {
        if (!this.enabled) return;
        const stream = this.getStream();
        if (!stream) return;
        stream.write(`${line}\n`);
    }

    /** Elimina archivos bot-*.log más viejos que retentionDays. */
    cleanup() {
        if (!this.enabled || this.retentionDays <= 0) return;

        fs.readdir(this.dir, (err, files) => {
            if (err) return; // la carpeta puede no existir aún
            const cutoff = Date.now() - this.retentionDays * 24 * 60 * 60 * 1000;
            for (const file of files) {
                if (!/^bot-\d{4}-\d{2}-\d{2}\.log$/.test(file)) continue;
                const full = path.join(this.dir, file);
                fs.stat(full, (statErr, stats) => {
                    if (statErr) return;
                    if (stats.mtimeMs < cutoff) {
                        fs.unlink(full, () => {});
                    }
                });
            }
        });
    }

    /** Cierra el stream activo (llamar en shutdown del bot). */
    close() {
        this._closeStream();
    }
}

const fileManager = new LogFileManager();

// Limpieza de logs antiguos: al arrancar y luego cada 6 horas
setTimeout(() => fileManager.cleanup(), 10 * 1000);
setInterval(() => fileManager.cleanup(), 6 * 60 * 60 * 1000).unref();

// ─────────────────────────────────────────
// LOGGER
// ─────────────────────────────────────────

/** Adjunta metadatos opcionales (error, objeto) al mensaje. */
function formatMeta(meta: unknown): string {
    if (meta === undefined) return '';
    if (typeof meta === 'string') return ` ${meta}`;
    try {
        return ` ${JSON.stringify(meta)}`;
    } catch {
        return ` ${String(meta)}`;
    }
}

class Logger {
    static get level() {
        return current;
    }

    static isEnabled(name) {
        const level = LEVELS[name];
        if (!level) return false;
        return level.value <= current.value;
    }

    /** Núcleo: imprime a consola (con color) y escribe a archivo (plano). */
    static _emit(levelName, message) {
        const level = LEVELS[levelName];
        const timestamp = new Date().toISOString();
        const line = `[${timestamp}] [${level.label}] ${message}`;

        // Consola (solo si pasa el umbral)
        console.log(chalk.blue(`[${timestamp}]`) + chalk[level.color](` [${level.label}] `) + message);

        // Archivo (siempre que esté activado, independiente del LOG_LEVEL de consola)
        fileManager.write(line);
    }

    static error(message: string, meta?: unknown) {
        this._emit('error', message + formatMeta(meta));
    }

    static warn(message: string, meta?: unknown) {
        if (!this.isEnabled('warn')) return;
        this._emit('warn', message + formatMeta(meta));
    }

    static info(message: string, meta?: unknown) {
        if (!this.isEnabled('info')) return;
        this._emit('info', message + formatMeta(meta));
    }

    static success(message) {
        if (!this.isEnabled('info')) return;
        const timestamp = new Date().toISOString();
        const line = `[${timestamp}] [SUCCESS] ${message}`;
        console.log(chalk.blue(`[${timestamp}]`) + chalk.green(' [SUCCESS] ') + message);
        fileManager.write(line);
    }

    static debug(message: string, meta?: unknown) {
        if (!this.isEnabled('debug')) return;
        this._emit('debug', message + formatMeta(meta));
    }

    static silly(message) {
        if (!this.isEnabled('silly') && process.env.NODE_ENV !== 'development') return;
        this._emit('silly', message);
    }

    static command(user, command, guild = null) {
        if (!this.isEnabled('info')) return;
        const timestamp = new Date().toISOString();
        const guildInfo = guild ? ` en ${guild}` : ' en DM';
        const line = `[${timestamp}] [COMMAND] ${user} ejecutó /${command}${guildInfo}`;
        console.log(
            `${chalk.blue(`[${timestamp}]`) + chalk.magenta(' [COMMAND] ')}${user} ejecutó /${command}${guildInfo}`,
        );
        fileManager.write(line);
    }

    /** Cierra el stream del archivo de logs. Llamar en el shutdown del bot. */
    static close() {
        fileManager.close();
    }
}

// Escape hatch interno (tests, shutdown desde otros entry points)
Object.assign(Logger, { _fileManager: fileManager });

export default Logger;
