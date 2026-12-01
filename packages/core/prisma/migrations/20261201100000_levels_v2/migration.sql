-- AlterTable
ALTER TABLE "level_settings"
    ADD COLUMN "xp_rate" DOUBLE PRECISION NOT NULL DEFAULT 1,
    ADD COLUMN "reward_mode" TEXT NOT NULL DEFAULT 'STACK',
    ADD COLUMN "remove_on_level_down" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "reset_on_leave" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "announce_mode" TEXT NOT NULL DEFAULT 'CURRENT',
    ADD COLUMN "announce_message" TEXT,
    ADD COLUMN "announce_embed_enabled" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "announce_template" JSONB,
    ADD COLUMN "no_xp_roles_mode" TEXT NOT NULL DEFAULT 'deny',
    ADD COLUMN "no_xp_channels_mode" TEXT NOT NULL DEFAULT 'deny',
    ADD COLUMN "voice_xp_enabled" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "voice_xp_per_minute" INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN "rank_card" JSONB;
