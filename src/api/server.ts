import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import formbody from '@fastify/formbody';
import sensible from '@fastify/sensible';
import { config } from '../config.js';
import { registerRoutes } from './routes.js';
import { seedBuiltinProfiles } from '../profiles/seedProfiles.js';

const app = Fastify({ logger: true });

await app.register(sensible);
await app.register(multipart, { limits: { fileSize: config.maxUploadBytes } });
await app.register(formbody);
await registerRoutes(app);
await seedBuiltinProfiles();

await app.listen({ host: '0.0.0.0', port: config.port });
