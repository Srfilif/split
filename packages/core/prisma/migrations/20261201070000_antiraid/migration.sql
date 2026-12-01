-- CreateTable
CREATE TABLE "antiraid_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "join_threshold" INTEGER NOT NULL DEFAULT 5,
    "window_seconds" INTEGER NOT NULL DEFAULT 10,
    "action" TEXT NOT NULL DEFAULT 'ALERT',
    "alert_channel_id" TEXT,

    CONSTRAINT "antiraid_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "antiraid_settings_guildId_key" ON "antiraid_settings"("guildId");

