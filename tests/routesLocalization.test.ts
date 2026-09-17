import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import formbody from '@fastify/formbody';
import sensible from '@fastify/sensible';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  tmpPdfPath: '',
  createdJobs: [] as Array<Record<string, unknown>>,
  createdProfiles: [] as Array<Record<string, unknown>>,
  updatedProfiles: [] as Array<Record<string, unknown>>,
  profileFindUnique: vi.fn(),
  jobFindUnique: vi.fn()
}));

vi.mock('../src/db.js', () => ({
  prisma: {
    printProfile: {
      findMany: vi.fn(async () => []),
      findUnique: state.profileFindUnique,
      create: vi.fn(async ({ data }) => {
        state.createdProfiles.push(data);
        return { id: data.slug, ...data };
      }),
      update: vi.fn(async ({ where, data }) => {
        state.updatedProfiles.push({ where, data });
        return { id: where.id, ...data };
      })
    },
    job: {
      create: vi.fn(async ({ data }) => {
        state.createdJobs.push(data);
        return data;
      }),
      findUnique: state.jobFindUnique,
      update: vi.fn(async ({ where, data }) => ({ id: where.id, ...data }))
    },
    processingLog: {
      create: vi.fn(async () => ({})),
      findMany: vi.fn(async () => [])
    },
    reportIssueStatus: {
      findMany: vi.fn(async () => []),
      upsert: vi.fn(async () => ({}))
    }
  }
}));

vi.mock('../src/api/uploadAdmission.js', () => ({
  admitUpload: vi.fn(async () => () => undefined)
}));

vi.mock('../src/queue/preflightQueue.js', () => ({
  enqueuePreflight: vi.fn(async () => undefined),
  preflightQueue: { getJobCounts: vi.fn(async () => ({ waiting: 0, delayed: 0, prioritized: 0, active: 0 })) }
}));

vi.mock('../src/storage/localStorage.js', async () => {
  const actual = await vi.importActual<typeof import('../src/storage/localStorage.js')>('../src/storage/localStorage.js');
  return {
    ...actual,
    saveUploadedPdf: vi.fn(async (_jobId, part) => {
      for await (const _chunk of part.file) {
        // Drain the multipart stream like the real storage layer does.
      }
      return state.tmpPdfPath;
    })
  };
});

vi.mock('../src/preflight/tools/qpdf.js', () => ({
  readQdfSignals: vi.fn(async () => ({ rgbObjects: [] }))
}));

vi.mock('../src/preflight/tools/pdfimages.js', () => ({
  readPdfImages: vi.fn(async () => [])
}));

const { registerRoutes } = await import('../src/api/routes.js');

async function buildApp() {
  const app = Fastify();
  await app.register(sensible);
  await app.register(multipart);
  await app.register(formbody);
  await registerRoutes(app);
  return app;
}

function multipartBody(parts: Array<{ name: string; value: string; filename?: string; contentType?: string }>) {
  const boundary = `----test-${Math.random().toString(16).slice(2)}`;
  const chunks: string[] = [];
  for (const part of parts) {
    chunks.push(`--${boundary}\r\n`);
    chunks.push(
      `Content-Disposition: form-data; name="${part.name}"${part.filename ? `; filename="${part.filename}"` : ''}\r\n`
    );
    if (part.contentType) chunks.push(`Content-Type: ${part.contentType}\r\n`);
    chunks.push(`\r\n${part.value}\r\n`);
  }
  chunks.push(`--${boundary}--\r\n`);
  return {
    payload: Buffer.from(chunks.join('')),
    contentType: `multipart/form-data; boundary=${boundary}`
  };
}

describe('localized routes', () => {
  beforeEach(async () => {
    state.createdJobs = [];
    state.createdProfiles = [];
    state.updatedProfiles = [];
    state.profileFindUnique.mockReset();
    state.jobFindUnique.mockReset();
    state.tmpPdfPath = path.join(os.tmpdir(), `checkit-route-${Date.now()}-${Math.random().toString(16).slice(2)}.pdf`);
    await fs.writeFile(state.tmpPdfPath, '%PDF-1.7\n%%EOF\n');
  });

  afterEach(async () => {
    await fs.rm(state.tmpPdfPath, { force: true });
  });

  it('sets the language cookie when lang query is present', async () => {
    const app = await buildApp();
    const response = await app.inject({ method: 'GET', url: '/profiles?lang=en' });
    await app.close();

    expect(response.statusCode).toBe(200);
    expect(response.headers['set-cookie']).toContain('prepress_lang=en');
    expect(response.body).toContain('Print profiles');
  });

  it('serves the demo report page and screenshot', async () => {
    const app = await buildApp();
    const [page, screenshot] = await Promise.all([
      app.inject({ method: 'GET', url: '/demo-error-report.html' }),
      app.inject({ method: 'GET', url: '/demo-error-report.png' })
    ]);
    await app.close();

    expect(page.statusCode).toBe(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.body).toContain('Критично перед печатью');
    expect(screenshot.statusCode).toBe(200);
    expect(screenshot.headers['content-type']).toContain('image/png');
    expect(screenshot.rawPayload.byteLength).toBeGreaterThan(10_000);
  });

  it('stores selected language on uploaded jobs', async () => {
    state.profileFindUnique.mockResolvedValue({ id: 'profile-1', config: {}, name: 'Profile' });
    const app = await buildApp();
    const body = multipartBody([
      { name: 'profileId', value: 'profile-1' },
      { name: 'language', value: 'en' },
      { name: 'reportRetentionDays', value: '5' },
      { name: 'file', value: '%PDF-1.7\n%%EOF\n', filename: 'file.pdf', contentType: 'application/pdf' }
    ]);

    const response = await app.inject({
      method: 'POST',
      url: '/jobs?lang=ru',
      headers: { 'content-type': body.contentType, 'content-length': String(body.payload.length), accept: 'application/json' },
      payload: body.payload
    });
    await app.close();

    expect(response.statusCode).toBe(200);
    expect(state.createdJobs[0]).toMatchObject({ profileId: 'profile-1', language: 'en', reportRetentionDays: 5 });
  }, 15_000);

  it('adds current-language locales when importing profile JSON', async () => {
    state.profileFindUnique.mockResolvedValue(null);
    const app = await buildApp();
    const body = multipartBody([
      {
        name: 'file',
        filename: 'profile.json',
        contentType: 'application/json',
        value: JSON.stringify({ id: 'imported-profile', name: 'Imported profile', description: 'Imported description' })
      }
    ]);

    const response = await app.inject({
      method: 'POST',
      url: '/profiles/import?lang=en',
      headers: { 'content-type': body.contentType },
      payload: body.payload
    });
    await app.close();

    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe('/profiles/imported-profile?lang=en');
    expect(state.createdProfiles[0].config).toMatchObject({
      locales: { en: { name: 'Imported profile', description: 'Imported description' } }
    });
  });

  it('imports profile JSON wrapped in a config object', async () => {
    state.profileFindUnique.mockResolvedValue(null);
    const app = await buildApp();
    const body = multipartBody([
      {
        name: 'file',
        filename: 'profile.json',
        contentType: 'application/json',
        value: JSON.stringify({
          config: { id: 'wrapped-profile', name: 'Wrapped profile', description: 'Wrapped description' }
        })
      }
    ]);

    const response = await app.inject({
      method: 'POST',
      url: '/profiles/import?lang=en',
      headers: { 'content-type': body.contentType },
      payload: body.payload
    });
    await app.close();

    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe('/profiles/wrapped-profile?lang=en');
    expect(state.createdProfiles[0].config).toMatchObject({
      id: 'wrapped-profile',
      name: 'Wrapped profile',
      locales: { en: { name: 'Wrapped profile', description: 'Wrapped description' } }
    });
  });

  it('updates profile translation metadata in one profile record', async () => {
    state.profileFindUnique.mockResolvedValue({
      id: 'profile-1',
      slug: 'profile-1',
      name: 'Старый профиль',
      description: 'Старое описание',
      isBuiltin: false,
      config: { id: 'profile-1', name: 'Старый профиль', locales: { ru: { name: 'Старый профиль' } } }
    });
    const app = await buildApp();

    const response = await app.inject({
      method: 'POST',
      url: '/profiles/profile-1/translations?lang=en',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams({
        ruName: 'Русский профиль',
        ruDescription: 'Русское описание',
        enName: 'English profile',
        enDescription: 'English description'
      }).toString()
    });
    await app.close();

    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe('/profiles/profile-1?lang=en');
    expect(state.updatedProfiles[0]).toMatchObject({
      where: { id: 'profile-1' },
      data: {
        name: 'Русский профиль',
        description: 'Русское описание',
        config: {
          locales: {
            ru: { name: 'Русский профиль', description: 'Русское описание' },
            en: { name: 'English profile', description: 'English description' }
          }
        }
      }
    });
  });

  it('renders public reports in the job language instead of the current query language', async () => {
    state.jobFindUnique.mockResolvedValue({
      id: 'job-1',
      shareToken: 'token-1',
      reportExpiresAt: new Date(Date.now() + 60_000),
      reportRetentionDays: 3,
      previewPath: null,
      originalPath: state.tmpPdfPath,
      language: 'en',
      report: {
        status: 'failed',
        printStatus: 'Critical',
        profileId: 'profile-1',
        profileName: 'English profile',
        generatedAt: new Date().toISOString(),
        fileName: 'file.pdf',
        summary: { errors: 1, warnings: 0, infos: 0 },
        document: { pageCount: 1, pageSizes: [{ page: 1, widthMm: 90, heightMm: 50 }], colorSpaces: ['DeviceRGB'], spotColors: [] },
        issues: [
          {
            code: 'RGB_OBJECTS_FOUND',
            severity: 'error',
            title: 'В макете есть RGB-объекты',
            message: 'PDF содержит RGB-объекты.',
            actual: { rgbObjects: [], rgbImages: [] }
          }
        ]
      }
    });
    const app = await buildApp();

    const response = await app.inject({ method: 'GET', url: '/r/token-1?lang=ru', headers: { host: 'example.test' } });
    await app.close();

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('<html lang="en">');
    expect(response.body).toContain('The layout contains RGB objects');
    expect(response.body).not.toContain('В макете есть RGB-объекты');
  });
});
