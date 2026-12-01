-- CreateTable
CREATE TABLE "verification_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "message_id" TEXT,
    "published_at" TIMESTAMP(3),
    "publish_requested_at" TIMESTAMP(3),
    "publish_error" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auto_role_settings" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auto_role_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_roles" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "run_at" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduled_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_menus" (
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

    CONSTRAINT "role_menus_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "verification_settings_guildId_key" ON "verification_settings"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "auto_role_settings_guildId_key" ON "auto_role_settings"("guildId");

-- CreateIndex
CREATE INDEX "scheduled_roles_run_at_idx" ON "scheduled_roles"("run_at");

-- CreateIndex
CREATE INDEX "scheduled_roles_guildId_user_id_idx" ON "scheduled_roles"("guildId", "user_id");

-- CreateIndex
CREATE INDEX "role_menus_guildId_idx" ON "role_menus"("guildId");
