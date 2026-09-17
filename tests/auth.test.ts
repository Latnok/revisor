import Fastify from 'fastify';
import sensible from '@fastify/sensible';
import { describe, expect, it } from 'vitest';
import { config } from '../src/config.js';
import { jobAccessCookieHeader, registerAuth } from '../src/api/auth.js';

function basicAuth(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}

describe('auth origin checks', () => {
  it('allows same-origin POSTs behind a trusted reverse proxy', async () => {
    const previous = {
      authToken: config.authToken,
      basicAuthUser: config.basicAuthUser,
      basicAuthPassword: config.basicAuthPassword,
      requireAuth: config.requireAuth
    };
    config.authToken = undefined;
    config.basicAuthUser = 'operator';
    config.basicAuthPassword = 'secret';
    config.requireAuth = true;

    const app = Fastify({ trustProxy: true });
    await app.register(sensible);
    await registerAuth(app);
    app.post('/protected', async () => ({ ok: true }));

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/protected',
        headers: {
          authorization: basicAuth('operator', 'secret'),
          origin: 'https://check.example',
          host: 'app:3000',
          'x-forwarded-host': 'check.example',
          'x-forwarded-proto': 'https'
        }
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
    } finally {
      await app.close();
      config.authToken = previous.authToken;
      config.basicAuthUser = previous.basicAuthUser;
      config.basicAuthPassword = previous.basicAuthPassword;
      config.requireAuth = previous.requireAuth;
    }
  });

  it('protects internal job routes unless the uploader has a job access cookie', async () => {
    const previous = {
      authToken: config.authToken,
      basicAuthUser: config.basicAuthUser,
      basicAuthPassword: config.basicAuthPassword,
      requireAuth: config.requireAuth,
      sessionTtlMs: config.sessionTtlMs
    };
    config.authToken = undefined;
    config.basicAuthUser = 'operator';
    config.basicAuthPassword = 'secret';
    config.requireAuth = true;
    config.sessionTtlMs = 60_000;

    const app = Fastify();
    await app.register(sensible);
    await registerAuth(app);
    app.get('/jobs/job-1', async () => ({ ok: true }));
    app.get('/jobs/job-1/report', async () => ({ ok: true }));
    app.get('/r/share-1', async () => ({ ok: true }));

    try {
      const publicJob = await app.inject({ method: 'GET', url: '/jobs/job-1', headers: { accept: 'application/json' } });
      const publicReport = await app.inject({ method: 'GET', url: '/jobs/job-1/report', headers: { accept: 'application/json' } });
      const publicShare = await app.inject({ method: 'GET', url: '/r/share-1', headers: { accept: 'application/json' } });
      const cookie = jobAccessCookieHeader('job-1')?.split(';')[0];
      const ownerJob = await app.inject({ method: 'GET', url: '/jobs/job-1', headers: { cookie, accept: 'application/json' } });

      expect(publicJob.statusCode).toBe(401);
      expect(publicReport.statusCode).toBe(401);
      expect(publicShare.statusCode).toBe(200);
      expect(ownerJob.statusCode).toBe(200);
    } finally {
      await app.close();
      config.authToken = previous.authToken;
      config.basicAuthUser = previous.basicAuthUser;
      config.basicAuthPassword = previous.basicAuthPassword;
      config.requireAuth = previous.requireAuth;
      config.sessionTtlMs = previous.sessionTtlMs;
    }
  });

  it('requires operator auth before editing shared report issue statuses', async () => {
    const previous = {
      authToken: config.authToken,
      basicAuthUser: config.basicAuthUser,
      basicAuthPassword: config.basicAuthPassword,
      requireAuth: config.requireAuth
    };
    config.authToken = undefined;
    config.basicAuthUser = 'operator';
    config.basicAuthPassword = 'secret';
    config.requireAuth = true;

    const app = Fastify();
    await app.register(sensible);
    await registerAuth(app);
    app.post('/r/share-1/issues/status', async () => ({ ok: true }));

    try {
      const publicEdit = await app.inject({
        method: 'POST',
        url: '/r/share-1/issues/status',
        headers: { accept: 'application/json' },
        payload: {}
      });
      const operatorEdit = await app.inject({
        method: 'POST',
        url: '/r/share-1/issues/status',
        headers: { authorization: basicAuth('operator', 'secret'), accept: 'application/json' },
        payload: {}
      });

      expect(publicEdit.statusCode).toBe(401);
      expect(operatorEdit.statusCode).toBe(200);
    } finally {
      await app.close();
      config.authToken = previous.authToken;
      config.basicAuthUser = previous.basicAuthUser;
      config.basicAuthPassword = previous.basicAuthPassword;
      config.requireAuth = previous.requireAuth;
    }
  });

  it('keeps public upload and shared report routes public when they include query params', async () => {
    const previous = {
      authToken: config.authToken,
      basicAuthUser: config.basicAuthUser,
      basicAuthPassword: config.basicAuthPassword,
      requireAuth: config.requireAuth
    };
    config.authToken = undefined;
    config.basicAuthUser = 'operator';
    config.basicAuthPassword = 'secret';
    config.requireAuth = true;

    const app = Fastify();
    await app.register(sensible);
    await registerAuth(app);
    app.post('/jobs', async () => ({ ok: true }));
    app.get('/r/share-1', async () => ({ ok: true }));

    try {
      const upload = await app.inject({ method: 'POST', url: '/jobs?lang=en', headers: { accept: 'application/json' } });
      const report = await app.inject({ method: 'GET', url: '/r/share-1?lang=ru', headers: { accept: 'application/json' } });

      expect(upload.statusCode).toBe(200);
      expect(report.statusCode).toBe(200);
    } finally {
      await app.close();
      config.authToken = previous.authToken;
      config.basicAuthUser = previous.basicAuthUser;
      config.basicAuthPassword = previous.basicAuthPassword;
      config.requireAuth = previous.requireAuth;
    }
  });

  it('keeps demo report assets public without triggering browser basic auth', async () => {
    const previous = {
      authToken: config.authToken,
      basicAuthUser: config.basicAuthUser,
      basicAuthPassword: config.basicAuthPassword,
      requireAuth: config.requireAuth
    };
    config.authToken = undefined;
    config.basicAuthUser = 'operator';
    config.basicAuthPassword = 'secret';
    config.requireAuth = true;

    const app = Fastify();
    await app.register(sensible);
    await registerAuth(app);
    app.get('/demo-error-report.png', async (_request, reply) => reply.type('image/png').send('image'));
    app.get('/demo-error-report.html', async (_request, reply) => reply.type('text/html').send('report'));

    try {
      const image = await app.inject({ method: 'GET', url: '/demo-error-report.png', headers: { accept: 'image/png' } });
      const report = await app.inject({ method: 'GET', url: '/demo-error-report.html', headers: { accept: 'text/html' } });

      expect(image.statusCode).toBe(200);
      expect(image.headers['www-authenticate']).toBeUndefined();
      expect(report.statusCode).toBe(200);
      expect(report.headers.location).toBeUndefined();
    } finally {
      await app.close();
      config.authToken = previous.authToken;
      config.basicAuthUser = previous.basicAuthUser;
      config.basicAuthPassword = previous.basicAuthPassword;
      config.requireAuth = previous.requireAuth;
    }
  });
});
