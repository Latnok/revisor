import path from 'node:path';

export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://prepress:prepress@localhost:5432/prepress?schema=public',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  uploadDir: process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'),
  maxUploadBytes: 100 * 1024 * 1024
};
