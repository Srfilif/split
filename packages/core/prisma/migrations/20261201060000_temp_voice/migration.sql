-- CreateTable
CREATE TABLE "temp_voice_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "trigger_channel_id" TEXT,
    "category_id" TEXT,
    "name_template" TEXT NOT NULL DEFAULT 'Sala de {user}',

    CONSTRAINT "temp_voice_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "temp_voice_channels" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "temp_voice_channels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "temp_voice_settings_guildId_key" ON "temp_voice_settings"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "temp_voice_channels_channel_id_key" ON "temp_voice_channels"("channel_id");

-- CreateIndex
CREATE INDEX "temp_voice_channels_guildId_idx" ON "temp_voice_channels"("guildId");

