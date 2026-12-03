ALTER TABLE "ScrapeJob" ADD COLUMN "requestedCount" INTEGER NOT NULL DEFAULT 10;

CREATE TABLE "ChatRateEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatRateEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ChatRateEvent_userId_createdAt_idx" ON "ChatRateEvent"("userId", "createdAt");

CREATE TABLE "ChatScrapeProposal" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "keyword" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "requestedCount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "claimedAt" TIMESTAMP(3),
  "jobId" TEXT,
  CONSTRAINT "ChatScrapeProposal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ChatScrapeProposal_jobId_key" ON "ChatScrapeProposal"("jobId");
CREATE INDEX "ChatScrapeProposal_userId_organizationId_status_idx" ON "ChatScrapeProposal"("userId", "organizationId", "status");
