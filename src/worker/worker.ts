import { Worker } from 'bullmq';
import { prisma } from '../db.js';
import { connection, type PreflightJobData } from '../queue/preflightQueue.js';
import { analyzePdf } from '../preflight/analyzePdf.js';
import { runChecks } from '../preflight/runChecks.js';
import { loadProfile } from '../profiles/loadProfile.js';
import { buildReport } from '../reports/buildReport.js';
import { generatePreview } from '../preflight/tools/preview.js';
import { extractPdfImages } from '../preflight/tools/extractImages.js';
import { imageExtractDir, previewPath } from '../storage/localStorage.js';
import { seedBuiltinProfiles } from '../profiles/seedProfiles.js';

await seedBuiltinProfiles();

const worker = new Worker<PreflightJobData>(
  'preflight',
  async (job) => {
    const dbJob = await prisma.job.findUniqueOrThrow({ where: { id: job.data.jobId } });
    await prisma.job.update({ where: { id: dbJob.id }, data: { status: 'processing', error: null } });

    try {
      const profile = await loadProfile(dbJob.profileId);
      const analysis = await analyzePdf(dbJob.originalPath);
      const outputPreviewPath = previewPath(dbJob.id);
      await generatePreview(dbJob.originalPath, outputPreviewPath);
      await extractPdfImages(dbJob.originalPath, imageExtractDir(dbJob.id));
      const issues = runChecks(analysis, profile);
      const report = buildReport(analysis, profile, issues, dbJob.originalName ?? undefined);

      await prisma.job.update({
        where: { id: dbJob.id },
        data: {
          status: 'done',
          previewPath: outputPreviewPath,
          report: report as never
        }
      });
    } catch (error) {
      await prisma.job.update({
        where: { id: dbJob.id },
        data: { status: 'failed', error: error instanceof Error ? error.message : String(error) }
      });
      throw error;
    }
  },
  { connection }
);

worker.on('completed', (job) => {
  console.log(`Preflight job completed: ${job.id}`);
});

worker.on('failed', (job, error) => {
  console.error(`Preflight job failed: ${job?.id}`, error);
});
