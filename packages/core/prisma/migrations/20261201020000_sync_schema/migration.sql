-- CreateTable
CREATE TABLE "economy_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "currency_emoji" TEXT NOT NULL DEFAULT '🪙',
    "currency_name" TEXT NOT NULL DEFAULT 'monedas',
    "start_balance" INTEGER NOT NULL DEFAULT 100,
    "daily_base" INTEGER NOT NULL DEFAULT 250,
    "daily_streak_bonus" INTEGER NOT NULL DEFAULT 50,
    "daily_max_bonus" INTEGER NOT NULL DEFAULT 500,
    "work_min" INTEGER NOT NULL DEFAULT 50,
    "work_max" INTEGER NOT NULL DEFAULT 150,
    "work_cooldown" INTEGER NOT NULL DEFAULT 3600,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economy_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "economy_users" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "cash" INTEGER NOT NULL DEFAULT 0,
    "bank" INTEGER NOT NULL DEFAULT 0,
    "daily_streak" INTEGER NOT NULL DEFAULT 0,
    "last_daily_at" TIMESTAMP(3),
    "last_work_at" TIMESTAMP(3),
    "total_earned" INTEGER NOT NULL DEFAULT 0,
    "total_spent" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economy_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "economy_shop_items" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "settings_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" INTEGER NOT NULL,
    "role_id" TEXT,
    "stock" INTEGER,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "purchases" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economy_shop_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "economy_transactions" (
    "id" SERIAL NOT NULL,
    "guild_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "from_user_id" TEXT,
    "to_user_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "economy_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automod_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "antiInvite" BOOLEAN NOT NULL DEFAULT true,
    "antiLinks" BOOLEAN NOT NULL DEFAULT false,
    "antiWords" BOOLEAN NOT NULL DEFAULT true,
    "antiSpam" BOOLEAN NOT NULL DEFAULT true,
    "antiMention" BOOLEAN NOT NULL DEFAULT true,
    "antiMassEmoji" BOOLEAN NOT NULL DEFAULT false,
    "whitelistInvites" TEXT NOT NULL,
    "whitelistLinks" TEXT NOT NULL,
    "bannedWords" TEXT NOT NULL,
    "spamMessages" INTEGER NOT NULL DEFAULT 5,
    "spamWindowSec" INTEGER NOT NULL DEFAULT 5,
    "maxMentions" INTEGER NOT NULL DEFAULT 5,
    "maxEmojis" INTEGER NOT NULL DEFAULT 10,
    "action" TEXT NOT NULL DEFAULT 'DELETE',
    "timeoutSeconds" INTEGER NOT NULL DEFAULT 600,
    "logChannelId" TEXT,
    "exemptRoles" TEXT NOT NULL,
    "exemptChannels" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automod_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automod_strikes" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "content" TEXT,
    "messageId" TEXT,
    "channelId" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automod_strikes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automod_whitelist_words" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "word" TEXT NOT NULL,

    CONSTRAINT "automod_whitelist_words_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "economy_settings_guildId_key" ON "economy_settings"("guildId");

-- CreateIndex
CREATE INDEX "economy_users_guild_id_idx" ON "economy_users"("guild_id");

-- CreateIndex
CREATE UNIQUE INDEX "economy_users_guild_id_user_id_key" ON "economy_users"("guild_id", "user_id");

-- CreateIndex
CREATE INDEX "economy_shop_items_guild_id_idx" ON "economy_shop_items"("guild_id");

-- CreateIndex
CREATE INDEX "economy_transactions_guild_id_created_at_idx" ON "economy_transactions"("guild_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "automod_settings_guildId_key" ON "automod_settings"("guildId");

-- CreateIndex
CREATE INDEX "automod_strikes_guildId_userId_created_at_idx" ON "automod_strikes"("guildId", "userId", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "automod_whitelist_words_guildId_word_key" ON "automod_whitelist_words"("guildId", "word");

-- AddForeignKey
ALTER TABLE "economy_shop_items" ADD CONSTRAINT "economy_shop_items_settings_id_fkey" FOREIGN KEY ("settings_id") REFERENCES "economy_settings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

