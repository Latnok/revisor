import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { jobDir } from '../storage/localStorage.js';

type CleanupResult = {
  cutoff: Date;
  jobsDeleted: number;
  artifactDirsDeleted: number;
  orphanDirsDeleted: number;
  profilesDeleted: number;
};

function isSafeUploadChild(candidate: string): boolean {
  const uploadRoot = path.resolve(config.uploadDir);
  const resolved = path.resolve(candidate);
  return resolved !== uploadRoot && resolved.startsWith(`${uploadRoot}${path.sep}`);
}

async function removeDirIfSafe(candidate: string): Promise<boolean> {
  if (!isSafeUploadChild(candidate)) return false;
  await fs.rm(candidate, { recursive: true, force: true });
  return true;
}

async function cleanupOrphanDirs(validJobIds: Set<string>): Promise<number> {
  let deleted = 0;
  await fs.mkdir(config.uploadDir, { recursive: true });
  const entries = await fs.readdir(config.uploadDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory() || validJobIds.has(entry.name)) continue;
    if (await removeDirIfSafe(path.join(config.uploadDir, entry.name))) deleted += 1;
  }

  return deleted;
}

async function cleanupUnusedProfiles(cutoff: Date): Promise<number> {
  const recentJobs = await prisma.job.findMany({
    where: { createdAt: { gte: cutoff } },
    select: { profileId: true },
    distinct: ['profileId']
  });
  const activeProfileIds = recentJobs.map((job) => job.profileId);
  const result = await prisma.printProfile.deleteMany({
    where: {
      isBuiltin: false,
      createdAt: { lt: cutoff },
      id: { notIn: activeProfileIds }
    }
  });
  return result.count;
}

export async function cleanupOldJobs(now = new Date()): Promise<CleanupResult> {
  const cutoff = new Date(now.getTime() - config.cleanupRetentionDays * 24 * 60 * 60 * 1000);
  const oldJobs = await prisma.job.findMany({
    where: {
      OR: [
        { reportExpiresAt: { lt: now } },
        { reportExpiresAt: null, createdAt: { lt: cutoff } }
      ]
    },
    select: { id: true, originalPath: true }
  });

  let artifactDirsDeleted = 0;
  for (const job of oldJobs) {
    const artifactDir = path.dirname(job.originalPath || jobDir(job.id));
    if (await removeDirIfSafe(artifactDir)) artifactDirsDeleted += 1;
  }

  const ids = oldJobs.map((job) => job.id);
  const deleteResult = ids.length > 0 ? await prisma.job.deleteMany({ where: { id: { in: ids } } }) : { count: 0 };

  const remainingJobs = await prisma.job.findMany({ select: { id: true } });
  const orphanDirsDeleted = await cleanupOrphanDirs(new Set(remainingJobs.map((job) => job.id)));
  const profilesDeleted = await cleanupUnusedProfiles(cutoff);

  return {
    cutoff,
    jobsDeleted: deleteResult.count,
    artifactDirsDeleted,
    orphanDirsDeleted,
    profilesDeleted
  };
}

async function runOnce(): Promise<void> {
  const result = await cleanupOldJobs();
  console.log(JSON.stringify({ event: 'cleanup.jobs', ...result, cutoff: result.cutoff.toISOString() }));
}

async function runLoop(): Promise<void> {
  await runOnce();
  const timer = setInterval(() => {
    void runOnce().catch((error) => {
      console.error(JSON.stringify({ event: 'cleanup.jobs.failed', error: error instanceof Error ? error.message : String(error) }));
    });
  }, config.cleanupIntervalMs);

  async function shutdown(): Promise<void> {
    clearInterval(timer);
    await prisma.$disconnect();
  }

  process.once('SIGINT', () => {
    void shutdown().finally(() => process.exit(0));
  });

  process.once('SIGTERM', () => {
    void shutdown().finally(() => process.exit(0));
  });
}

const isDirectRun = process.argv[1] ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;

if (isDirectRun && process.argv.includes('--loop')) {
  await runLoop();
} else if (isDirectRun) {
  await runOnce();
  await prisma.$disconnect();
}
