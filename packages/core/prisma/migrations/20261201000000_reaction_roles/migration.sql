-- CreateTable
CREATE TABLE "reaction_role_panels" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "messageId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reaction_role_panels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reaction_role_items" (
    "id" SERIAL NOT NULL,
    "panel_id" INTEGER NOT NULL,
    "role_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "emoji" TEXT,

    CONSTRAINT "reaction_role_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reaction_role_panels_guildId_idx" ON "reaction_role_panels"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "reaction_role_items_panel_id_role_id_key" ON "reaction_role_items"("panel_id", "role_id");

-- AddForeignKey
ALTER TABLE "reaction_role_items" ADD CONSTRAINT "reaction_role_items_panel_id_fkey" FOREIGN KEY ("panel_id") REFERENCES "reaction_role_panels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

