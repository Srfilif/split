-- CreateTable
CREATE TABLE "forms" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'FORM',
    "name" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_submissions" (
    "id" SERIAL NOT NULL,
    "form_id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "user_id" TEXT,
    "username" TEXT,
    "answers" JSONB NOT NULL,
    "status" TEXT,
    "reviewed_by" TEXT,
    "channel_id" TEXT,
    "message_id" TEXT,
    "posted_at" TIMESTAMP(3),
    "post_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "forms_guildId_idx" ON "forms"("guildId");

-- CreateIndex
CREATE INDEX "form_submissions_form_id_user_id_idx" ON "form_submissions"("form_id", "user_id");

-- CreateIndex
CREATE INDEX "form_submissions_posted_at_idx" ON "form_submissions"("posted_at");

-- CreateIndex
CREATE INDEX "form_submissions_guildId_idx" ON "form_submissions"("guildId");

-- AddForeignKey
ALTER TABLE "form_submissions" ADD CONSTRAINT "form_submissions_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
