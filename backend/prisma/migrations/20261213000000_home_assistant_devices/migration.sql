-- Per-user Home Assistant device ownership and command scope.
CREATE TABLE "HomeAssistantDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "area" TEXT,
    "domain" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "capabilities" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeAssistantDevice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "HomeAssistantDevice_userId_entityId_key" ON "HomeAssistantDevice"("userId", "entityId");
CREATE INDEX "HomeAssistantDevice_userId_enabled_idx" ON "HomeAssistantDevice"("userId", "enabled");

ALTER TABLE "HomeAssistantDevice" ADD CONSTRAINT "HomeAssistantDevice_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

