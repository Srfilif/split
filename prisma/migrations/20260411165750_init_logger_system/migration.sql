/*
  Warnings:

  - You are about to drop the column `bad_words_filter` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `created_at` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `link_protection` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `max_emojis` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `max_mentions` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `spam_protection` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `updated_at` on the `automod_config` table. All the data in the column will be lost.
  - You are about to drop the column `modlog_channel` on the `guild_settings` table. All the data in the column will be lost.
  - You are about to drop the column `welcome_channel` on the `guild_settings` table. All the data in the column will be lost.
  - Added the required column `updatedAt` to the `automod_config` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "LogEvent" AS ENUM ('MESSAGE_DELETE', 'MESSAGE_EDIT', 'MEMBER_JOIN', 'MEMBER_LEAVE', 'MEMBER_BAN', 'ROLE_CREATE', 'ROLE_DELETE', 'CHANNEL_CREATE', 'CHANNEL_DELETE');

-- DropIndex
DROP INDEX "WelcomeSettings_guildId_idx";

-- AlterTable
ALTER TABLE "automod_config" DROP COLUMN "bad_words_filter",
DROP COLUMN "created_at",
DROP COLUMN "link_protection",
DROP COLUMN "max_emojis",
DROP COLUMN "max_mentions",
DROP COLUMN "spam_protection",
DROP COLUMN "updated_at",
ADD COLUMN     "badWordsFilter" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "linkProtection" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "maxEmojis" INTEGER DEFAULT 10,
ADD COLUMN     "maxMentions" INTEGER DEFAULT 5,
ADD COLUMN     "spamProtection" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "guild_settings" DROP COLUMN "modlog_channel",
DROP COLUMN "welcome_channel";

-- CreateTable
CREATE TABLE "GuildLoggerSettings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuildLoggerSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoggerConfig" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "settingsId" INTEGER NOT NULL,
    "event" "LogEvent" NOT NULL,
    "channelId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "useEmbed" BOOLEAN NOT NULL DEFAULT true,
    "color" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoggerConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GuildLoggerSettings_guildId_key" ON "GuildLoggerSettings"("guildId");

-- CreateIndex
CREATE INDEX "LoggerConfig_guildId_idx" ON "LoggerConfig"("guildId");

-- CreateIndex
CREATE INDEX "LoggerConfig_event_idx" ON "LoggerConfig"("event");

-- CreateIndex
CREATE INDEX "LoggerConfig_settingsId_idx" ON "LoggerConfig"("settingsId");

-- AddForeignKey
ALTER TABLE "LoggerConfig" ADD CONSTRAINT "LoggerConfig_settingsId_fkey" FOREIGN KEY ("settingsId") REFERENCES "GuildLoggerSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
