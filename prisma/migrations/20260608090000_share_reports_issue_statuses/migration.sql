ALTER TABLE "Job" ADD COLUMN "shareToken" TEXT;
ALTER TABLE "Job" ADD COLUMN "reportExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Job_shareToken_key" ON "Job"("shareToken");

CREATE TABLE "ReportIssueStatus" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "issueKey" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ReportIssueStatus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReportIssueStatus_jobId_issueKey_key" ON "ReportIssueStatus"("jobId", "issueKey");
CREATE INDEX "ReportIssueStatus_jobId_idx" ON "ReportIssueStatus"("jobId");

ALTER TABLE "ReportIssueStatus"
  ADD CONSTRAINT "ReportIssueStatus_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
