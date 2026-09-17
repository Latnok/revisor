import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import { escapeHtml } from '../reports/renderHtmlReport.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SESSION_COOKIE = 'prepress_session';
const JOB_ACCESS_COOKIE_PREFIX = 'prepress_job_';

function routePath(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

function isPublicRoute(method: string, url: string): boolean {
  const pathname = routePath(url);
  if (pathname === '/healthz' || pathname === '/login') return true;
  if (method === 'GET' && /^\/(?:app\.css|demo-error-report\.(?:html|png)|favicon(?:-\d+x\d+)?\.(?:ico|svg|png)|apple-touch-icon(?:-\d+x\d+)?\.png|android-chrome-\d+x\d+\.png|mstile-\d+x\d+\.png|logo-symbol\.svg|safari-pinned-tab\.svg|browserconfig\.xml|og-image\.png|site\.webmanifest|robots\.txt|sitemap\.xml)$/.test(pathname)) return true;
  if (method === 'GET' && /^\/assets\/brand-logo\.png$/.test(pathname)) return true;
  if (method === 'GET' && pathname === '/') return true;
  if (method === 'POST' && pathname === '/jobs') return true;
  if (method === 'GET' && /^\/jobs\/[^/]+(?:\/(?:report(?:\.html)?|preview|rgb-objects|pages\/\d+\/preview|images\/\d+))?$/.test(pathname)) return false;
  if (method === 'GET' && /^\/r\/[^/]+(?:\/(?:report|preview|pages\/\d+\/preview|images\/\d+))?$/.test(pathname)) return true;
  return false;
}

function secureCompare(actual: string | undefined, expected: string | undefined): boolean {
  if (!actual || !expected) return false;
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function hasValidBearerAuth(request: FastifyRequest): boolean {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return false;
  return secureCompare(header.slice('Bearer '.length), config.authToken);
}

function hasValidBasicAuth(request: FastifyRequest): boolean {
  const header = request.headers.authorization;
  if (!header?.startsWith('Basic ')) return false;

  const decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator === -1) return false;

  return (
    secureCompare(decoded.slice(0, separator), config.basicAuthUser) &&
    secureCompare(decoded.slice(separator + 1), config.basicAuthPassword)
  );
}

function authSecret(): string | undefined {
  return config.authToken || config.basicAuthPassword;
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

function sign(value: string): string | undefined {
  const secret = authSecret();
  if (!secret) return undefined;
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

function jobAccessCookieName(jobId: string): string {
  return `${JOB_ACCESS_COOKIE_PREFIX}${jobId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export function jobAccessCookieHeader(jobId: string): string | undefined {
  const signature = sign(`job:${jobId}`);
  if (!signature) return undefined;
  const secure = config.secureCookies ? '; Secure' : '';
  return `${jobAccessCookieName(jobId)}=${encodeURIComponent(signature)}; Path=/jobs/${encodeURIComponent(jobId)}; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(config.sessionTtlMs / 1000)}${secure}`;
}

function hasValidJobAccess(request: FastifyRequest, jobId: string): boolean {
  const cookie = parseCookies(request.headers.cookie)[jobAccessCookieName(jobId)];
  return Boolean(cookie && secureCompare(cookie, sign(`job:${jobId}`)));
}

function jobIdFromInternalRoute(method: string, url: string): string | undefined {
  if (method !== 'GET') return undefined;
  const match = routePath(url).match(/^\/jobs\/([^/]+)(?:\/|$)/);
  return match ? decodeURIComponent(match[1]) : undefined;
}

function createSession(username: string): string | undefined {
  const payload = Buffer.from(JSON.stringify({ username, expiresAt: Date.now() + config.sessionTtlMs })).toString('base64url');
  const signature = sign(payload);
  return signature ? `${payload}.${signature}` : undefined;
}

function hasValidSession(request: FastifyRequest): boolean {
  const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
  if (!token) return false;

  const [payload, signature] = token.split('.');
  if (!payload || !signature || !secureCompare(signature, sign(payload))) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { username?: unknown; expiresAt?: unknown };
    return typeof session.username === 'string' && typeof session.expiresAt === 'number' && session.expiresAt > Date.now();
  } catch {
    return false;
  }
}

function hasConfiguredAuth(): boolean {
  return Boolean(config.authToken) || Boolean(config.basicAuthUser && config.basicAuthPassword);
}

export function hasAuthenticatedAccess(request: FastifyRequest): boolean {
  return !hasConfiguredAuth() || hasValidBearerAuth(request) || hasValidBasicAuth(request) || hasValidSession(request);
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function forwardedHostCandidates(request: FastifyRequest): string[] {
  const hosts = [
    firstHeader(request.headers.host),
    firstHeader(request.headers['x-forwarded-host'])?.split(',')[0]?.trim(),
    request.hostname
  ].filter((value): value is string => Boolean(value));
  return [...new Set(hosts)];
}

function hasSameOrigin(request: FastifyRequest): boolean {
  const origin = firstHeader(request.headers.origin);
  if (!origin) return true;

  try {
    const originUrl = new URL(origin);
    const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
    for (const host of forwardedHostCandidates(request)) {
      const hostUrl = new URL(`${request.protocol ?? 'http'}://${host}`);
      const sameHost = originUrl.host === hostUrl.host;
      const sameLoopback = loopbackHosts.has(originUrl.hostname) && loopbackHosts.has(hostUrl.hostname);
      if (sameHost || sameLoopback) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function loginPage(error?: string): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Login</title>
  <style>
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#f5f5f7; color:#1d1d1f; font:15px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
    main { width:min(420px, calc(100vw - 32px)); background:#fff; border:1px solid rgba(0,0,0,.08); border-radius:8px; padding:24px; box-shadow:0 12px 32px rgba(0,0,0,.08); }
    h1 { margin:0 0 18px; font-size:24px; line-height:1.2; }
    label { display:block; margin:14px 0 6px; color:#6e6e73; font-size:13px; font-weight:650; }
    input { width:100%; padding:11px 12px; border:1px solid #d7d7dc; border-radius:8px; background:#fbfbfd; font:inherit; }
    button { width:100%; margin-top:18px; min-height:40px; border:0; border-radius:8px; background:#007aff; color:#fff; font:inherit; font-weight:650; cursor:pointer; }
    .error { color:#d70015; margin:0 0 12px; }
  </style>
</head>
<body>
  <main>
    <h1>Prepress Checker</h1>
    ${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
    <form method="post" action="/login">
      <label for="username">User</label>
      <input id="username" name="username" autocomplete="username" required autofocus>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required>
      <button type="submit">Login</button>
    </form>
  </main>
</body>
</html>`;
}

function sessionCookie(value: string, maxAge: number): string {
  const secure = config.secureCookies ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function registerAuth(app: FastifyInstance): Promise<void> {
  const authConfigured = hasConfiguredAuth();

  if (config.requireAuth && !authConfigured) {
    throw new Error('Authentication is required in production. Set PREPRESS_AUTH_TOKEN or PREPRESS_BASIC_USER/PREPRESS_BASIC_PASSWORD.');
  }

  app.get('/login', async (_request, reply) => {
    reply.type('text/html; charset=utf-8');
    return loginPage();
  });

  app.post('/login', async (request, reply) => {
    const body = request.body as { username?: string; password?: string };
    const username = body.username ?? '';
    const password = body.password ?? '';
    if (!secureCompare(username, config.basicAuthUser) || !secureCompare(password, config.basicAuthPassword)) {
      reply.code(401).type('text/html; charset=utf-8');
      return loginPage('Invalid username or password');
    }

    const token = createSession(username);
    if (!token) throw app.httpErrors.internalServerError('Session signing is not configured');
    reply.header('set-cookie', sessionCookie(token, Math.floor(config.sessionTtlMs / 1000)));
    return reply.redirect('/');
  });

  app.post('/logout', async (_request, reply) => {
    reply.header('set-cookie', sessionCookie('', 0));
    return reply.redirect('/login');
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'no-referrer');
    reply.header('x-frame-options', 'DENY');

    if (isPublicRoute(request.method, request.url) || !authConfigured) return;

    const internalJobId = jobIdFromInternalRoute(request.method, request.url);
    if (internalJobId && hasValidJobAccess(request, internalJobId)) return;

    if (UNSAFE_METHODS.has(request.method) && !hasSameOrigin(request)) {
      throw app.httpErrors.forbidden('Cross-origin state-changing requests are not allowed');
    }

    if (hasAuthenticatedAccess(request)) return;

    if (request.headers.accept?.includes('text/html')) return reply.redirect('/login');
    reply.header('www-authenticate', 'Basic realm="Prepress Checker"');
    throw app.httpErrors.unauthorized('Authentication required');
  });
}
