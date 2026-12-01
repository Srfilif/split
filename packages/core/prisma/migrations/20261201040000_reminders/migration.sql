-- CreateTable
CREATE TABLE "reminders" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "guildId" TEXT,
    "channel_id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "delivered" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reminders_delivered_due_at_idx" ON "reminders"("delivered", "due_at");

-- CreateIndex
CREATE INDEX "reminders_user_id_delivered_idx" ON "reminders"("user_id", "delivered");

