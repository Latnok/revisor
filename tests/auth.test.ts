import Fastify from 'fastify';
import sensible from '@fastify/sensible';
import { describe, expect, it } from 'vitest';
import { config } from '../src/config.js';
import { registerAuth } from '../src/api/auth.js';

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
});
