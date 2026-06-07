CREATE TABLE "ProcessingLog" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "fileName" TEXT,
  "fileSizeBytes" INTEGER,
  "browserFingerprint" TEXT NOT NULL,
  "ip" TEXT,
  "userAgent" TEXT,
  "link" TEXT,
  "status" TEXT NOT NULL,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ProcessingLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProcessingLog_createdAt_idx" ON "ProcessingLog"("createdAt");
CREATE INDEX "ProcessingLog_status_idx" ON "ProcessingLog"("status");
CREATE INDEX "ProcessingLog_jobId_idx" ON "ProcessingLog"("jobId");

ALTER TABLE "ProcessingLog"
  ADD CONSTRAINT "ProcessingLog_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
