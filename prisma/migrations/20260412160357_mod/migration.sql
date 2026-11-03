/*
  Warnings:

  - You are about to drop the `automod_config` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `moderation_actions` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `warnings` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('WARN', 'KICK', 'BAN', 'UNBAN', 'TIMEOUT', 'UNTIMEOUT', 'SOFTBAN', 'AUTOMOD');

-- CreateEnum
CREATE TYPE "ModerationSource" AS ENUM ('BOT', 'MODERATOR', 'AUTOMOD', 'SYSTEM');

-- DropTable
DROP TABLE "automod_config";

-- DropTable
DROP TABLE "moderation_actions";

-- DropTable
DROP TABLE "warnings";

-- CreateTable
CREATE TABLE "ModerationCase" (
    "id" SERIAL NOT NULL,
    "caseNumber" INTEGER NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "executorId" TEXT,
    "action" "ModerationAction" NOT NULL,
    "source" "ModerationSource" NOT NULL,
    "reason" TEXT,
    "channelId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModerationCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Warning" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Warning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationConfig" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "warnLimit" INTEGER NOT NULL DEFAULT 3,
    "autoAction" "ModerationAction" NOT NULL DEFAULT 'TIMEOUT',
    "autoDuration" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModerationConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ModerationCase_guildId_userId_idx" ON "ModerationCase"("guildId", "userId");

-- CreateIndex
CREATE INDEX "ModerationCase_executorId_idx" ON "ModerationCase"("executorId");

-- CreateIndex
CREATE INDEX "ModerationCase_action_idx" ON "ModerationCase"("action");

-- CreateIndex
CREATE UNIQUE INDEX "ModerationCase_guildId_caseNumber_key" ON "ModerationCase"("guildId", "caseNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Warning_caseId_key" ON "Warning"("caseId");

-- CreateIndex
CREATE INDEX "Warning_guildId_userId_idx" ON "Warning"("guildId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ModerationConfig_guildId_key" ON "ModerationConfig"("guildId");

-- AddForeignKey
ALTER TABLE "Warning" ADD CONSTRAINT "Warning_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ModerationCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
