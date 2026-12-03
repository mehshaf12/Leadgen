-- Shared rate limiter for login, registration, scraping, AI and exports.
CREATE TABLE "SecurityRateEvent" (
    "id" TEXT NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SecurityRateEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SecurityRateEvent_key_createdAt_idx" ON "SecurityRateEvent"("key", "createdAt");
CREATE INDEX "SecurityRateEvent_createdAt_idx" ON "SecurityRateEvent"("createdAt");

-- Source-provided stable place identity, scoped per organization and provider.
-- Nullable for older data. PostgreSQL permits multiple NULL values here.
ALTER TABLE "Business" ADD COLUMN "sourcePlaceId" TEXT;
CREATE UNIQUE INDEX "Business_organizationId_source_sourcePlaceId_key" ON "Business"("organizationId", "source", "sourcePlaceId");
