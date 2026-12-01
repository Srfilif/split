/**
 * Claves, TTLs y payloads del canal Redis entre el bot y la API.
 * El bot publica; la API sirve. Sin Redis, la API degrada a offline/vacío.
 */
import { z } from 'zod';
import { publicCommandsSchema, publicStatsSchema } from './api.js';

export const BOT_STATS_KEY = 'split:bot:stats';
export const BOT_COMMANDS_KEY = 'split:bot:commands';
export const BOT_STATS_TTL_SECONDS = 90;
export const BOT_COMMANDS_TTL_SECONDS = 24 * 3600;

export const botStatsPayloadSchema = publicStatsSchema.extend({ at: z.number() });
export type BotStatsPayload = z.infer<typeof botStatsPayloadSchema>;

export const botCommandsPayloadSchema = publicCommandsSchema;
export type BotCommandsPayload = z.infer<typeof botCommandsPayloadSchema>;
