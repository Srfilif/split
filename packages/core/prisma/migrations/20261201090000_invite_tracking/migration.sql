-- CreateTable
CREATE TABLE "invite_joins" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "inviterId" TEXT,
    "code" TEXT,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),

    CONSTRAINT "invite_joins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "invite_joins_guildId_inviterId_idx" ON "invite_joins"("guildId", "inviterId");

-- CreateIndex
CREATE INDEX "invite_joins_guildId_memberId_idx" ON "invite_joins"("guildId", "memberId");
