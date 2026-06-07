import { Queue } from 'bullmq';
import { config } from '../config.js';

const redisUrl = new URL(config.redisUrl);

export const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),
  password: redisUrl.password || undefined
};

export type PreflightJobData = {
  jobId: string;
};

export const preflightQueue = new Queue('preflight', { connection });

export async function enqueuePreflight(jobId: string): Promise<void> {
  await preflightQueue.add('preflight', { jobId }, {
    attempts: config.queueAttempts,
    backoff: { type: 'fixed', delay: config.queueBackoffMs },
    removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
    removeOnFail: { age: 7 * 24 * 60 * 60, count: 1000 }
  });
}
