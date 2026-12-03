BEGIN;
LOCK TABLE "ScrapeJob", "Organization" IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "ScrapeJob" WHERE status IN ('PENDING','RUNNING')) THEN
    RAISE EXCEPTION 'Drain legacy jobs and reconcile their quota before migration';
  END IF;
END $$;
ALTER TABLE "ScrapeJob"
  ADD COLUMN "reservedCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "leaseToken" TEXT,
  ADD COLUMN "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "startIntentAt" TIMESTAMP(3),
  ADD COLUMN "providerRunId" TEXT,
  ADD CONSTRAINT scrape_reservation CHECK (
    "requestedCount" BETWEEN 1 AND 10 AND
    ((status IN ('PENDING','RUNNING') AND "reservedCount" = "requestedCount")
      OR (status IN ('FAILED','COMPLETED') AND "reservedCount" = 0))),
  ADD CONSTRAINT scrape_run_intent CHECK ("providerRunId" IS NULL OR "startIntentAt" IS NOT NULL);
CREATE UNIQUE INDEX "ScrapeJob_providerRunId_key" ON "ScrapeJob"("providerRunId");
CREATE INDEX "ScrapeJob_status_nextAttemptAt_idx" ON "ScrapeJob"(status,"nextAttemptAt");
ALTER TABLE "Organization" ADD CONSTRAINT quota_nonnegative CHECK ("leadsGenerated" >= 0 AND "leadLimit" >= 0);
COMMIT;
