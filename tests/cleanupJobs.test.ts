import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../src/config.js';

const state = vi.hoisted(() => ({
  jobs: [] as Array<{ id: string; originalPath: string; createdAt: Date; reportExpiresAt: Date | null; profileId: string }>,
  profiles: [] as Array<{ id: string; isBuiltin: boolean; createdAt: Date }>
}));

vi.mock('../src/db.js', () => ({
  prisma: {
    job: {
      findMany: vi.fn(async (args?: { where?: unknown; select?: Record<string, boolean>; distinct?: string[] }) => {
        const where = args?.where as
          | {
              OR?: Array<{ reportExpiresAt?: { lt: Date } | null; createdAt?: { lt?: Date; gte?: Date } }>;
              createdAt?: { gte?: Date };
            }
          | undefined;

        let rows = [...state.jobs];
        if (where?.OR) {
          rows = rows.filter((job) =>
            where.OR?.some((condition) => {
              const expired = condition.reportExpiresAt && job.reportExpiresAt && job.reportExpiresAt < condition.reportExpiresAt.lt;
              const oldWithoutExpiry =
                condition.reportExpiresAt === null &&
                condition.createdAt?.lt &&
                job.reportExpiresAt === null &&
                job.createdAt < condition.createdAt.lt;
              return expired || oldWithoutExpiry;
            })
          );
        } else if (where?.createdAt?.gte) {
          rows = rows.filter((job) => job.createdAt >= where.createdAt!.gte!);
        }

        if (args?.distinct?.includes('profileId')) {
          const seen = new Set<string>();
          rows = rows.filter((job) => {
            if (seen.has(job.profileId)) return false;
            seen.add(job.profileId);
            return true;
          });
        }

        const select = args?.select;
        if (!select) return rows;
        return rows.map((job) =>
          Object.fromEntries(Object.entries(select).filter(([, enabled]) => enabled).map(([key]) => [key, job[key as keyof typeof job]]))
        );
      }),
      deleteMany: vi.fn(async (args: { where?: { id?: { in?: string[] } } }) => {
        const ids = new Set(args.where?.id?.in ?? []);
        const before = state.jobs.length;
        state.jobs = state.jobs.filter((job) => !ids.has(job.id));
        return { count: before - state.jobs.length };
      })
    },
    printProfile: {
      deleteMany: vi.fn(async (args: { where?: { isBuiltin?: boolean; createdAt?: { lt?: Date }; id?: { notIn?: string[] } } }) => {
        const cutoff = args.where?.createdAt?.lt;
        const active = new Set(args.where?.id?.notIn ?? []);
        const before = state.profiles.length;
        state.profiles = state.profiles.filter((profile) => {
          const shouldDelete =
            profile.isBuiltin === args.where?.isBuiltin &&
            cutoff !== undefined &&
            profile.createdAt < cutoff &&
            !active.has(profile.id);
          return !shouldDelete;
        });
        return { count: before - state.profiles.length };
      })
    },
    $disconnect: vi.fn()
  }
}));

let previousUploadDir: string;
let previousRetentionDays: number;
let tempUploadDir: string;

beforeEach(async () => {
  previousUploadDir = config.uploadDir;
  previousRetentionDays = config.cleanupRetentionDays;
  tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'prepress-cleanup-test-'));
  config.uploadDir = tempUploadDir;
  config.cleanupRetentionDays = 3;
  state.jobs = [];
  state.profiles = [];
});

afterEach(async () => {
  config.uploadDir = previousUploadDir;
  config.cleanupRetentionDays = previousRetentionDays;
  await fs.rm(tempUploadDir, { recursive: true, force: true });
});

describe('cleanupOldJobs', () => {
  it('deletes expired job artifacts, orphan directories and unused custom profiles', async () => {
    const { cleanupOldJobs } = await import('../src/maintenance/cleanupJobs.js');
    const now = new Date('2026-07-06T12:00:00.000Z');
    const expiredJobDir = path.join(tempUploadDir, 'expired-job');
    const freshJobDir = path.join(tempUploadDir, 'fresh-job');
    const orphanDir = path.join(tempUploadDir, 'orphan-job');

    await fs.mkdir(expiredJobDir, { recursive: true });
    await fs.mkdir(freshJobDir, { recursive: true });
    await fs.mkdir(orphanDir, { recursive: true });
    await fs.writeFile(path.join(expiredJobDir, 'original.pdf'), '%PDF expired');
    await fs.writeFile(path.join(freshJobDir, 'original.pdf'), '%PDF fresh');
    await fs.writeFile(path.join(orphanDir, 'original.pdf'), '%PDF orphan');

    state.jobs = [
      {
        id: 'expired-job',
        originalPath: path.join(expiredJobDir, 'original.pdf'),
        createdAt: new Date('2026-07-01T12:00:00.000Z'),
        reportExpiresAt: new Date('2026-07-05T12:00:00.000Z'),
        profileId: 'old-profile'
      },
      {
        id: 'fresh-job',
        originalPath: path.join(freshJobDir, 'original.pdf'),
        createdAt: new Date('2026-07-06T11:00:00.000Z'),
        reportExpiresAt: new Date('2026-07-07T12:00:00.000Z'),
        profileId: 'active-profile'
      }
    ];
    state.profiles = [
      { id: 'old-profile', isBuiltin: false, createdAt: new Date('2026-07-01T12:00:00.000Z') },
      { id: 'active-profile', isBuiltin: false, createdAt: new Date('2026-07-01T12:00:00.000Z') },
      { id: 'builtin-profile', isBuiltin: true, createdAt: new Date('2026-07-01T12:00:00.000Z') }
    ];

    const result = await cleanupOldJobs(now);

    expect(result.jobsDeleted).toBe(1);
    expect(result.artifactDirsDeleted).toBe(1);
    expect(result.orphanDirsDeleted).toBe(1);
    expect(result.profilesDeleted).toBe(1);
    await expect(fs.stat(expiredJobDir)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(fs.stat(orphanDir)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(fs.stat(freshJobDir)).resolves.toBeTruthy();
    expect(state.jobs.map((job) => job.id)).toEqual(['fresh-job']);
    expect(state.profiles.map((profile) => profile.id).sort()).toEqual(['active-profile', 'builtin-profile']);
  });
});
