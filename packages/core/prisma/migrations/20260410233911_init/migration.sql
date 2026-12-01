-- CreateTable
CREATE TABLE "user_stats" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "commands_used" INTEGER NOT NULL DEFAULT 0,
    "last_command_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guild_settings" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "welcome_channel" TEXT,
    "modlog_channel" TEXT,
    "prefix" TEXT DEFAULT '!',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guild_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "command_logs" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "guild_id" TEXT,
    "command_name" TEXT NOT NULL,
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "command_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderation_actions" (
    "id" SERIAL NOT NULL,
    "case_id" INTEGER NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "moderator_id" TEXT NOT NULL,
    "action_type" TEXT NOT NULL,
    "reason" TEXT,
    "duration" INTEGER,
    "expires_at" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warnings" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "moderator_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warnings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mutes" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "moderator_id" TEXT NOT NULL,
    "reason" TEXT,
    "expires_at" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mutes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automod_config" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "spam_protection" BOOLEAN NOT NULL DEFAULT false,
    "link_protection" BOOLEAN NOT NULL DEFAULT false,
    "bad_words_filter" BOOLEAN NOT NULL DEFAULT false,
    "max_mentions" INTEGER DEFAULT 5,
    "max_emojis" INTEGER DEFAULT 10,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automod_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WelcomeSettings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channelId" TEXT,
    "message" TEXT,
    "embedEnabled" BOOLEAN NOT NULL DEFAULT false,
    "embedColor" TEXT DEFAULT '#5865F2',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WelcomeSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveSettings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channelId" TEXT,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaveSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_stats_user_id_key" ON "user_stats"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "guild_settings_guild_id_key" ON "guild_settings"("guild_id");

-- CreateIndex
CREATE INDEX "moderation_actions_guild_id_user_id_idx" ON "moderation_actions"("guild_id", "user_id");

-- CreateIndex
CREATE INDEX "moderation_actions_expires_at_idx" ON "moderation_actions"("expires_at");

-- CreateIndex
CREATE INDEX "warnings_guild_id_user_id_active_idx" ON "warnings"("guild_id", "user_id", "active");

-- CreateIndex
CREATE INDEX "mutes_active_expires_at_idx" ON "mutes"("active", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "automod_config_guild_id_key" ON "automod_config"("guild_id");

-- CreateIndex
CREATE UNIQUE INDEX "WelcomeSettings_guildId_key" ON "WelcomeSettings"("guildId");

-- CreateIndex
CREATE INDEX "WelcomeSettings_guildId_idx" ON "WelcomeSettings"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveSettings_guildId_key" ON "LeaveSettings"("guildId");

-- AddForeignKey
ALTER TABLE "command_logs" ADD CONSTRAINT "command_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_stats"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
