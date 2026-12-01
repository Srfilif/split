/*
  Warnings:

  - A unique constraint covering the columns `[guildId,event]` on the table `LoggerConfig` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "LoggerConfig_event_idx";

-- CreateIndex
CREATE UNIQUE INDEX "LoggerConfig_guildId_event_key" ON "LoggerConfig"("guildId", "event");
