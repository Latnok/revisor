import { Worker } from 'bullmq';
import { prisma } from '../db.js';
import { connection, type PreflightJobData } from '../queue/preflightQueue.js';
import { analyzePdf } from '../preflight/analyzePdf.js';
import { runChecks } from '../preflight/runChecks.js';
import { checkSafeMargin } from '../preflight/checks/safeMargin.js';
import { loadProfile } from '../profiles/loadProfile.js';
import { buildReport } from '../reports/buildReport.js';
import { createShareToken, reportExpiresAt } from '../reports/shareLinks.js';
import { generatePreview } from '../preflight/tools/preview.js';
import { extractPdfImages } from '../preflight/tools/extractImages.js';
import { imageExtractDir, previewPath } from '../storage/localStorage.js';
import { seedBuiltinProfiles } from '../profiles/seedProfiles.js';
import { config } from '../config.js';
import { sanitizePostgresJson, sanitizePostgresText } from '../dbSanitize.js';
import { normalizeLocale } from '../i18n.js';

await seedBuiltinProfiles();

const worker = new Worker<PreflightJobData>(
  'preflight',
  async (job) => {
    const dbJob = await prisma.job.findUniqueOrThrow({ where: { id: job.data.jobId } });
    await prisma.job.update({ where: { id: dbJob.id }, data: { status: 'processing', error: null } });
    await prisma.processingLog.updateMany({
      where: { jobId: dbJob.id },
      data: { status: 'processing', error: null }
    });

    try {
      const profile = await loadProfile(dbJob.profileId);
      const language = normalizeLocale((dbJob as { language?: string }).language) ?? 'ru';
      const profileForReport = {
        ...profile,
        name: profile.locales?.[language]?.name ?? profile.name
      };
      const analysis = await analyzePdf(dbJob.originalPath);
      const outputPreviewPath = previewPath(dbJob.id);
      await generatePreview(dbJob.originalPath, outputPreviewPath);
      await extractPdfImages(dbJob.originalPath, imageExtractDir(dbJob.id));
      const issues = [
        ...runChecks(analysis, profile),
        ...(await checkSafeMargin(dbJob.originalPath, analysis, profile))
      ];
      const report = buildReport(analysis, profileForReport, issues, dbJob.originalName ?? undefined);
      const sanitizedReport = sanitizePostgresJson(report);

      const shareToken = dbJob.shareToken ?? createShareToken();
      await prisma.job.update({
        where: { id: dbJob.id },
        data: {
          status: 'done',
          previewPath: outputPreviewPath,
          report: sanitizedReport as never,
          shareToken,
          reportExpiresAt: reportExpiresAt(dbJob.reportRetentionDays)
        }
      });
      await prisma.processingLog.updateMany({
        where: { jobId: dbJob.id },
        data: { status: 'ok', link: `/r/${shareToken}`, error: null }
      });
    } catch (error) {
      const errorMessage = sanitizePostgresText(error instanceof Error ? error.message : String(error));
      await prisma.job.update({
        where: { id: dbJob.id },
        data: { status: 'failed', error: errorMessage }
      });
      await prisma.processingLog.updateMany({
        where: { jobId: dbJob.id },
        data: { status: 'error', link: `/jobs/${dbJob.id}`, error: errorMessage }
      });
      throw error;
    }
  },
  { connection, concurrency: config.workerConcurrency }
);

worker.on('completed', (job) => {
  console.log(`Preflight job completed: ${job.id}`);
});

worker.on('failed', (job, error) => {
  console.error(`Preflight job failed: ${job?.id}`, error);
});

async function shutdown(): Promise<void> {
  await worker.close();
  await prisma.$disconnect();
}

process.once('SIGINT', () => {
  void shutdown().finally(() => process.exit(0));
});

process.once('SIGTERM', () => {
  void shutdown().finally(() => process.exit(0));
});
