-- CreateTable
CREATE TABLE "starboard_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channel_id" TEXT,
    "threshold" INTEGER NOT NULL DEFAULT 3,
    "allow_self_star" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "starboard_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "starboard_entries" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "source_channel_id" TEXT NOT NULL,
    "source_message_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "starboard_message_id" TEXT,
    "star_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "starboard_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "starboard_settings_guildId_key" ON "starboard_settings"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "starboard_entries_guildId_source_message_id_key" ON "starboard_entries"("guildId", "source_message_id");

