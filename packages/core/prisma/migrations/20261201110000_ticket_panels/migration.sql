-- AlterTable
ALTER TABLE "tickets" ADD COLUMN "panel_id" INTEGER, ADD COLUMN "answers" JSONB;

-- CreateTable
CREATE TABLE "ticket_panels" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "message_id" TEXT,
    "published_at" TIMESTAMP(3),
    "publish_requested_at" TIMESTAMP(3),
    "publish_error" TEXT,
    "config" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_panels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ticket_panels_guildId_idx" ON "ticket_panels"("guildId");
