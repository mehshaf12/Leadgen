CREATE TABLE "TrafficDaily" (
  "day" DATE NOT NULL,
  "event" TEXT NOT NULL,
  "path" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "hits" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "TrafficDaily_pkey" PRIMARY KEY ("day","event","path","source")
);
