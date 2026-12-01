/*
  Warnings:

  - You are about to drop the `GuildLoggerSettings` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `LoggerConfig` table. If the table is not empty, all the data it contains will be lost.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LogEvent" ADD VALUE 'MESSAGE_BULK_DELETE';
ALTER TYPE "LogEvent" ADD VALUE 'MEMBER_UNBAN';
ALTER TYPE "LogEvent" ADD VALUE 'MEMBER_KICK';
ALTER TYPE "LogEvent" ADD VALUE 'MEMBER_TIMEOUT';
ALTER TYPE "LogEvent" ADD VALUE 'MEMBER_ROLE_UPDATE';
ALTER TYPE "LogEvent" ADD VALUE 'MEMBER_NICKNAME_UPDATE';
ALTER TYPE "LogEvent" ADD VALUE 'ROLE_UPDATE';
ALTER TYPE "LogEvent" ADD VALUE 'CHANNEL_UPDATE';
ALTER TYPE "LogEvent" ADD VALUE 'VOICE_JOIN';
ALTER TYPE "LogEvent" ADD VALUE 'VOICE_LEAVE';
ALTER TYPE "LogEvent" ADD VALUE 'VOICE_MOVE';
ALTER TYPE "LogEvent" ADD VALUE 'GUILD_UPDATE';
ALTER TYPE "LogEvent" ADD VALUE 'EMOJI_CREATE';
ALTER TYPE "LogEvent" ADD VALUE 'EMOJI_DELETE';
ALTER TYPE "LogEvent" ADD VALUE 'INVITE_CREATE';
ALTER TYPE "LogEvent" ADD VALUE 'INVITE_DELETE';
ALTER TYPE "LogEvent" ADD VALUE 'AUTOMOD_ACTION';

-- DropForeignKey
ALTER TABLE "LoggerConfig" DROP CONSTRAINT "LoggerConfig_settingsId_fkey";

-- DropTable
DROP TABLE "GuildLoggerSettings";

-- DropTable
DROP TABLE "LoggerConfig";

-- CreateTable
CREATE TABLE "guild_logger_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "ignoreBots" BOOLEAN NOT NULL DEFAULT true,
    "ignoredChannels" JSONB,
    "ignoredRoles" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guild_logger_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "logger_configs" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "settingsId" INTEGER NOT NULL,
    "event" "LogEvent" NOT NULL,
    "channelId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "useEmbed" BOOLEAN NOT NULL DEFAULT true,
    "color" TEXT NOT NULL DEFAULT '#2B2D31',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "logger_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guild_logger_settings_guildId_key" ON "guild_logger_settings"("guildId");

-- CreateIndex
CREATE INDEX "logger_configs_guildId_idx" ON "logger_configs"("guildId");

-- CreateIndex
CREATE INDEX "logger_configs_settingsId_idx" ON "logger_configs"("settingsId");

-- CreateIndex
CREATE UNIQUE INDEX "logger_configs_guildId_event_key" ON "logger_configs"("guildId", "event");

-- AddForeignKey
ALTER TABLE "logger_configs" ADD CONSTRAINT "logger_configs_settingsId_fkey" FOREIGN KEY ("settingsId") REFERENCES "guild_logger_settings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
