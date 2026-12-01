-- CreateTable
CREATE TABLE "guild_purges" (
    "guildId" TEXT NOT NULL,
    "purge_at" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guild_purges_pkey" PRIMARY KEY ("guildId")
);

-- CreateIndex
CREATE INDEX "guild_purges_purge_at_idx" ON "guild_purges"("purge_at");
