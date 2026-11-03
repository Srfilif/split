/*
  Warnings:

  - Added the required column `updatedAt` to the `LeaveSettings` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'CLAIMED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SuggestionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "ModerationAction" ADD VALUE 'PURGE';

-- AlterTable
ALTER TABLE "LeaveSettings" ADD COLUMN     "embedColor" TEXT DEFAULT '#ED4245',
ADD COLUMN     "embedEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "embed_footer" TEXT,
ADD COLUMN     "embed_image_url" TEXT,
ADD COLUMN     "embed_thumbnail_url" TEXT,
ADD COLUMN     "embed_title" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "WelcomeSettings" ADD COLUMN     "auto_role_id" TEXT,
ADD COLUMN     "dm_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "dm_message" TEXT,
ADD COLUMN     "embed_footer" TEXT,
ADD COLUMN     "embed_image_url" TEXT,
ADD COLUMN     "embed_thumbnail_url" TEXT,
ADD COLUMN     "embed_title" TEXT;

-- CreateTable
CREATE TABLE "tempbans" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "moderator_id" TEXT NOT NULL,
    "reason" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tempbans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_levels" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 0,
    "message_count" INTEGER NOT NULL DEFAULT 0,
    "last_xp_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "level_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "xp_per_message" INTEGER NOT NULL DEFAULT 15,
    "cooldown_seconds" INTEGER NOT NULL DEFAULT 60,
    "announce_channel_id" TEXT,
    "no_xp_roles" JSONB,
    "no_xp_channels" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "level_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "level_rewards" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "settingsId" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "role_id" TEXT NOT NULL,

    CONSTRAINT "level_rewards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "panel_channel_id" TEXT,
    "transcript_channel_id" TEXT,
    "category_id" TEXT,
    "staff_ping_channel_id" TEXT,
    "support_role_id" TEXT,
    "panel_title" TEXT NOT NULL DEFAULT '🎫 Soporte',
    "panel_description" TEXT NOT NULL DEFAULT 'Presiona el botón para abrir un ticket privado con el staff.',
    "button_text" TEXT NOT NULL DEFAULT 'Abrir ticket',
    "ticket_counter" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "settings_id" INTEGER NOT NULL,
    "ticket_number" INTEGER NOT NULL,
    "channel_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "claimed_by" TEXT,
    "closed_by" TEXT,
    "reason" TEXT,
    "close_reason" TEXT,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimed_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giveaways" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "prize" TEXT NOT NULL,
    "winner_count" INTEGER NOT NULL DEFAULT 1,
    "host_id" TEXT NOT NULL,
    "required_role_id" TEXT,
    "start_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "ended" BOOLEAN NOT NULL DEFAULT false,
    "winners" JSONB,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "giveaways_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giveaway_entries" (
    "id" SERIAL NOT NULL,
    "giveawayId" INTEGER NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "giveaway_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suggestion_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channel_id" TEXT,
    "log_channel_id" TEXT,
    "staff_role_id" TEXT,
    "auto_approve" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suggestion_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suggestions" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "settings_id" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "message_id" TEXT,
    "user_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "SuggestionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" TEXT,
    "review_note" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suggestion_votes" (
    "id" SERIAL NOT NULL,
    "suggestionId" INTEGER NOT NULL,
    "user_id" TEXT NOT NULL,
    "direction" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suggestion_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purge_logs" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "executor_id" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purge_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tempbans_completed_expires_at_idx" ON "tempbans"("completed", "expires_at");

-- CreateIndex
CREATE INDEX "user_levels_guild_id_xp_idx" ON "user_levels"("guild_id", "xp");

-- CreateIndex
CREATE UNIQUE INDEX "user_levels_guild_id_user_id_key" ON "user_levels"("guild_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "level_settings_guildId_key" ON "level_settings"("guildId");

-- CreateIndex
CREATE INDEX "level_rewards_guildId_idx" ON "level_rewards"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "level_rewards_settingsId_level_key" ON "level_rewards"("settingsId", "level");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_settings_guildId_key" ON "ticket_settings"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_channel_id_key" ON "tickets"("channel_id");

-- CreateIndex
CREATE INDEX "tickets_guildId_user_id_idx" ON "tickets"("guildId", "user_id");

-- CreateIndex
CREATE INDEX "tickets_status_idx" ON "tickets"("status");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_guildId_ticket_number_key" ON "tickets"("guildId", "ticket_number");

-- CreateIndex
CREATE UNIQUE INDEX "giveaways_messageId_key" ON "giveaways"("messageId");

-- CreateIndex
CREATE INDEX "giveaways_guildId_ended_idx" ON "giveaways"("guildId", "ended");

-- CreateIndex
CREATE INDEX "giveaways_ends_at_idx" ON "giveaways"("ends_at");

-- CreateIndex
CREATE INDEX "giveaway_entries_giveawayId_idx" ON "giveaway_entries"("giveawayId");

-- CreateIndex
CREATE UNIQUE INDEX "giveaway_entries_giveawayId_user_id_key" ON "giveaway_entries"("giveawayId", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "suggestion_settings_guildId_key" ON "suggestion_settings"("guildId");

-- CreateIndex
CREATE INDEX "suggestions_guildId_status_idx" ON "suggestions"("guildId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "suggestions_guildId_number_key" ON "suggestions"("guildId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "suggestion_votes_suggestionId_user_id_key" ON "suggestion_votes"("suggestionId", "user_id");

-- CreateIndex
CREATE INDEX "purge_logs_guild_id_created_at_idx" ON "purge_logs"("guild_id", "created_at");

-- AddForeignKey
ALTER TABLE "level_rewards" ADD CONSTRAINT "level_rewards_settingsId_fkey" FOREIGN KEY ("settingsId") REFERENCES "level_settings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_settings_id_fkey" FOREIGN KEY ("settings_id") REFERENCES "ticket_settings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giveaway_entries" ADD CONSTRAINT "giveaway_entries_giveawayId_fkey" FOREIGN KEY ("giveawayId") REFERENCES "giveaways"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_settings_id_fkey" FOREIGN KEY ("settings_id") REFERENCES "suggestion_settings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suggestion_votes" ADD CONSTRAINT "suggestion_votes_suggestionId_fkey" FOREIGN KEY ("suggestionId") REFERENCES "suggestions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
