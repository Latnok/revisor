import path from 'node:path';

function optionalPositiveNumber(value: string | undefined, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://prepress:prepress@localhost:5432/prepress?schema=public',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  uploadDir: process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'),
  maxUploadBytes: optionalPositiveNumber(process.env.MAX_UPLOAD_BYTES, 100 * 1024 * 1024),
  pdfToolTimeoutMs: optionalPositiveNumber(process.env.PDF_TOOL_TIMEOUT_MS, 60_000),
  queueAttempts: optionalPositiveNumber(process.env.QUEUE_ATTEMPTS, 2),
  queueBackoffMs: optionalPositiveNumber(process.env.QUEUE_BACKOFF_MS, 3_000),
  workerConcurrency: optionalPositiveNumber(process.env.WORKER_CONCURRENCY, 1),
  uploadRateWindowMs: optionalPositiveNumber(process.env.UPLOAD_RATE_WINDOW_MS, 60_000),
  uploadRateMax: optionalPositiveNumber(process.env.UPLOAD_RATE_MAX, 5),
  uploadConcurrentMax: optionalPositiveNumber(process.env.UPLOAD_CONCURRENT_MAX, 2),
  queueDepthMax: optionalPositiveNumber(process.env.QUEUE_DEPTH_MAX, 20),
  cleanupRetentionDays: optionalPositiveNumber(process.env.CLEANUP_RETENTION_DAYS, 3),
  cleanupIntervalMs: optionalPositiveNumber(process.env.CLEANUP_INTERVAL_MS, 24 * 60 * 60 * 1000),
  reportRetentionDays: optionalPositiveNumber(process.env.REPORT_RETENTION_DAYS, 3),
  authToken: process.env.PREPRESS_AUTH_TOKEN,
  basicAuthUser: process.env.PREPRESS_BASIC_USER,
  basicAuthPassword: process.env.PREPRESS_BASIC_PASSWORD,
  requireAuth: process.env.REQUIRE_AUTH === 'true' || process.env.NODE_ENV === 'production',
  trustProxy: process.env.TRUST_PROXY === 'true',
  sessionTtlMs: optionalPositiveNumber(process.env.SESSION_TTL_MS, 12 * 60 * 60 * 1000),
  secureCookies: process.env.SECURE_COOKIES === 'true'
};
