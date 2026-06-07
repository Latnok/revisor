import type { FastifyInstance, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import { preflightQueue } from '../queue/preflightQueue.js';

type RateBucket = {
  resetAt: number;
  count: number;
};

const rateBuckets = new Map<string, RateBucket>();
const activeUploads = new Map<string, number>();

function authIdentity(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (!header?.startsWith('Basic ')) return undefined;

  const decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  return separator === -1 ? undefined : `user:${decoded.slice(0, separator)}`;
}

function identityKey(request: FastifyRequest): string {
  return authIdentity(request) ?? `ip:${request.ip}`;
}

function cleanupExpiredBuckets(now: number): void {
  for (const [key, bucket] of rateBuckets) {
    if (bucket.resetAt <= now) rateBuckets.delete(key);
  }
}

function reserveUploadSlot(key: string): () => void {
  activeUploads.set(key, (activeUploads.get(key) ?? 0) + 1);
  let released = false;

  return () => {
    if (released) return;
    released = true;
    const next = (activeUploads.get(key) ?? 1) - 1;
    if (next <= 0) activeUploads.delete(key);
    else activeUploads.set(key, next);
  };
}

export async function admitUpload(app: FastifyInstance, request: FastifyRequest): Promise<() => void> {
  const key = identityKey(request);
  const now = Date.now();
  cleanupExpiredBuckets(now);

  const bucket = rateBuckets.get(key) ?? { resetAt: now + config.uploadRateWindowMs, count: 0 };
  if (bucket.resetAt <= now) {
    bucket.resetAt = now + config.uploadRateWindowMs;
    bucket.count = 0;
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);

  if (bucket.count > config.uploadRateMax) {
    throw app.httpErrors.tooManyRequests('Upload rate limit exceeded');
  }

  if ((activeUploads.get(key) ?? 0) >= config.uploadConcurrentMax) {
    throw app.httpErrors.tooManyRequests('Too many concurrent uploads');
  }

  const release = reserveUploadSlot(key);
  try {
    const counts = await preflightQueue.getJobCounts('waiting', 'delayed', 'prioritized', 'active');
    const queueDepth = counts.waiting + counts.delayed + counts.prioritized + counts.active;
    if (queueDepth >= config.queueDepthMax) {
      throw app.httpErrors.serviceUnavailable('Preflight queue is full');
    }
  } catch (error) {
    release();
    throw error;
  }

  return release;
}
