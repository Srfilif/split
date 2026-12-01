/**
 * Raíz de composición del contexto de voz temporal.
 */
import type { PrismaClient } from '@prisma/client';
import {
    ConfigureTempVoiceUseCase,
    ForgetTempChannelUseCase,
    HandleVoiceChangeUseCase,
    RegisterTempChannelUseCase,
    TempVoiceFinder,
} from './application/temp-voice-use-cases.js';
import { PrismaTempVoiceRepository } from './infrastructure/persistence/prisma-temp-voice-repository.js';

export function createTempVoiceModule(deps: { prisma: PrismaClient }) {
    const repo = new PrismaTempVoiceRepository(deps.prisma);
    return {
        configure: new ConfigureTempVoiceUseCase(repo),
        handleChange: new HandleVoiceChangeUseCase(repo),
        register: new RegisterTempChannelUseCase(repo),
        forget: new ForgetTempChannelUseCase(repo),
        finder: new TempVoiceFinder(repo),
        repo,
    };
}

export type TempVoiceModule = ReturnType<typeof createTempVoiceModule>;
