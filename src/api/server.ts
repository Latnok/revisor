import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import formbody from '@fastify/formbody';
import sensible from '@fastify/sensible';
import { config } from '../config.js';
import { registerRoutes } from './routes.js';
import { seedBuiltinProfiles } from '../profiles/seedProfiles.js';
import { registerAuth } from './auth.js';
import { prisma } from '../db.js';

const app = Fastify({ logger: true, trustProxy: config.trustProxy });

await app.register(sensible);
await app.register(multipart, { limits: { fileSize: config.maxUploadBytes } });
await app.register(formbody);
await registerAuth(app);
await registerRoutes(app);
await seedBuiltinProfiles();

await app.listen({ host: '0.0.0.0', port: config.port });

async function shutdown(): Promise<void> {
  await app.close();
  await prisma.$disconnect();
}

process.once('SIGINT', () => {
  void shutdown().finally(() => process.exit(0));
});

process.once('SIGTERM', () => {
  void shutdown().finally(() => process.exit(0));
});
