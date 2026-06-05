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
  await preflightQueue.add('preflight', { jobId }, { attempts: 2, backoff: { type: 'fixed', delay: 3000 } });
}
