import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { text as streamText } from 'node:stream/consumers';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../db.js';
import { enqueuePreflight } from '../queue/preflightQueue.js';
import { renderHtmlReport } from '../reports/renderHtmlReport.js';
import { buildProfileFromForm } from '../profiles/profileForm.js';
import { createPrintProfile, listProfiles } from '../profiles/loadProfile.js';
import { jobCreatedPage, jobStatusPage } from './pages/jobs.js';
import { processingLogsPage } from './pages/logs.js';
import { newProfilePage, profilePage, profilesPage } from './pages/profiles.js';
import { uploadPage } from './pages/upload.js';
import { config } from '../config.js';
import { clampReportRetentionDays, createShareToken, reportExpiresAt } from '../reports/shareLinks.js';
import { extractPdfImages } from '../preflight/tools/extractImages.js';
import { generatePagePreview } from '../preflight/tools/preview.js';
import { readPdfImages } from '../preflight/tools/pdfimages.js';
import { readQdfSignals } from '../preflight/tools/qpdf.js';
import { InvalidPdfError, imageExtractDir, imagePathCandidates, jobDir, pagePreviewPath, saveUploadedPdf } from '../storage/localStorage.js';
import { admitUpload } from './uploadAdmission.js';
import { localeCookieHeader, normalizeLocale, resolveLocale, shouldPersistLocale, type Locale } from '../i18n.js';
import { hasAuthenticatedAccess, jobAccessCookieHeader } from './auth.js';

const ISSUE_STATUSES = new Set(['todo', 'in_progress', 'done', 'needs_help']);
const MAX_PROFILE_IMPORT_BYTES = 1024 * 1024;

function pageLocale(request: FastifyRequest, reply: FastifyReply): Locale {
  const locale = resolveLocale(request);
  if (shouldPersistLocale(request)) reply.header('set-cookie', localeCookieHeader(locale));
  return locale;
}

async function uniqueProfileSlug(baseSlug: string): Promise<string> {
  let slug = baseSlug;
  let suffix = 2;
  while (await prisma.printProfile.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

function shortDateTimeSuffix(date = new Date()): string {
  const part = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear()).slice(-2)}${part(date.getMonth() + 1)}${part(date.getDate())}-${part(date.getHours())}${part(date.getMinutes())}`;
}

async function uniqueImportedProfileSlug(baseSlug: string): Promise<{ slug: string; duplicate: boolean; suffix?: string }> {
  if (!(await prisma.printProfile.findUnique({ where: { slug: baseSlug } }))) return { slug: baseSlug, duplicate: false };

  const suffix = shortDateTimeSuffix();
  const datedBase = `${baseSlug}-${suffix}`;
  let slug = datedBase;
  let counter = 2;
  while (await prisma.printProfile.findUnique({ where: { slug } })) {
    slug = `${datedBase}-${counter}`;
    counter += 1;
  }
  return { slug, duplicate: true, suffix: slug.slice(baseSlug.length + 1) };
}

function slugifyProfileId(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `profile-${Date.now()}`;
}

function parseImportedProfileConfig(value: string): Record<string, unknown> {
  const parsed = JSON.parse(value) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Profile JSON must be an object');
  }
  const root = parsed as Record<string, unknown>;
  const config =
    asRecord(root.config).name || asRecord(root.config).locales
      ? asRecord(root.config)
      : asRecord(root.profile).name || asRecord(root.profile).locales
        ? asRecord(root.profile)
        : root;
  if (typeof config.name !== 'string' || config.name.trim().length < 2) {
    throw new Error('Profile JSON must contain a name');
  }
  return config;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function optionalTrimmedText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

async function enrichReportForHtml(job: { originalPath: string; report: unknown }) {
  const report = structuredClone(job.report) as Parameters<typeof renderHtmlReport>[0];
  const rgbIssue = report.issues.find((issue) => issue.code === 'RGB_OBJECTS_FOUND');
  const actual = rgbIssue?.actual;
  const actualObject = actual && typeof actual === 'object' && !Array.isArray(actual) ? (actual as Record<string, unknown>) : {};
  const hasRgbObjects =
    actual && typeof actual === 'object' && !Array.isArray(actual) && Array.isArray(actualObject.rgbObjects);
  const hasRgbImages =
    actual && typeof actual === 'object' && !Array.isArray(actual) && Array.isArray(actualObject.rgbImages);

  if (rgbIssue && (!hasRgbObjects || !hasRgbImages)) {
    const [signals, images] = await Promise.all([readQdfSignals(job.originalPath), readPdfImages(job.originalPath)]);
    const rgbImages = images
      .filter((image) => image.color?.toLowerCase() === 'rgb')
      .map((image) => ({
        imageIndex: image.index,
        page: image.page,
        widthPx: image.widthPx,
        heightPx: image.heightPx,
        xPpi: image.xPpi,
        yPpi: image.yPpi
      }));
    rgbIssue.actual = {
      colorSpaces: report.document.colorSpaces,
      ...actualObject,
      rgbObjects: hasRgbObjects ? actualObject.rgbObjects : signals.rgbObjects,
      rgbImages
    };
    rgbIssue.message =
      signals.rgbObjects.length > 0
        ? `PDF содержит RGB-объекты. Найдено объектов: ${signals.rgbObjects.length}.`
        : rgbIssue.message;
  }

  return report;
}

function publicOrigin(request: { protocol: string; headers: { host?: string } }): string {
  return `${request.protocol}://${request.headers.host ?? `127.0.0.1:${config.port}`}`;
}

async function ensureShareableJob(job: { id: string; shareToken: string | null; reportExpiresAt: Date | null; reportRetentionDays: number }) {
  if (job.shareToken && job.reportExpiresAt) return job;
  return prisma.job.update({
    where: { id: job.id },
    data: {
      shareToken: job.shareToken ?? createShareToken(),
      reportExpiresAt: job.reportExpiresAt ?? reportExpiresAt(job.reportRetentionDays)
    },
    select: { id: true, shareToken: true, reportExpiresAt: true, reportRetentionDays: true }
  });
}

async function issueStatusMap(jobId: string): Promise<Record<string, 'todo' | 'in_progress' | 'done' | 'needs_help'>> {
  const rows = await prisma.reportIssueStatus.findMany({ where: { jobId }, select: { issueKey: true, status: true } });
  return Object.fromEntries(rows.map((row) => [row.issueKey, row.status])) as Record<string, 'todo' | 'in_progress' | 'done' | 'needs_help'>;
}

function assertReportAvailable(app: FastifyInstance, job: { report: unknown; reportExpiresAt: Date | null }): void {
  if (!job.report) throw app.httpErrors.notFound('Report is not ready');
  if (job.reportExpiresAt && job.reportExpiresAt.getTime() <= Date.now()) throw app.httpErrors.gone('Report has expired');
}

function browserFingerprint(request: FastifyRequest): string {
  const source = [
    request.ip,
    request.headers['user-agent'] ?? '',
    request.headers['accept-language'] ?? '',
    request.headers['accept-encoding'] ?? '',
    request.headers['sec-ch-ua'] ?? '',
    request.headers['sec-ch-ua-platform'] ?? ''
  ].join('|');
  return createHash('sha256').update(source).digest('hex').slice(0, 24);
}

function requestUserAgent(request: FastifyRequest): string | undefined {
  const value = request.headers['user-agent'];
  return typeof value === 'string' ? value : undefined;
}

function isPublicAsset(filename: string): boolean {
  return /^(?:app\.css|demo-error-report\.(?:html|png)|favicon(?:-\d+x\d+)?\.(?:ico|svg|png)|apple-touch-icon(?:-\d+x\d+)?\.png|android-chrome-\d+x\d+\.png|mstile-\d+x\d+\.png|logo-symbol\.svg|safari-pinned-tab\.svg|browserconfig\.xml|og-image\.png|site\.webmanifest|robots\.txt|sitemap\.xml)$/.test(filename);
}

function contentTypeForAsset(filename: string): string {
  if (filename.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filename.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filename.endsWith('.ico')) return 'image/x-icon';
  if (filename.endsWith('.svg')) return 'image/svg+xml';
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.webmanifest')) return 'application/manifest+json';
  if (filename.endsWith('.xml')) return 'application/xml; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

function publicAssets(): Record<string, string> {
  const publicDir = path.resolve(process.cwd(), 'public');
  if (!fs.existsSync(publicDir)) return {};
  return Object.fromEntries(
    fs
      .readdirSync(publicDir)
      .filter(isPublicAsset)
      .map((filename) => [`/${filename}`, contentTypeForAsset(filename)])
  );
}

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/healthz', async () => ({ ok: true }));

  for (const [url, contentType] of Object.entries(publicAssets())) {
    app.get(url, async (_request, reply) => {
      const assetPath = path.resolve(process.cwd(), 'public', url.slice(1));
      if (!fs.existsSync(assetPath)) throw app.httpErrors.notFound('Asset not found');
      reply.header('cache-control', url.endsWith('.css') || url.endsWith('.html') ? 'public, max-age=300' : 'public, max-age=86400');
      return reply.type(contentType).send(fs.createReadStream(assetPath));
    });
  }

  app.get('/assets/brand-logo.png', async (_request, reply) => {
    const logoPath = path.resolve(process.cwd(), 'public', 'brand-logo.png');
    if (!fs.existsSync(logoPath)) throw app.httpErrors.notFound('Brand logo not found');
    return reply.type('image/png').send(fs.createReadStream(logoPath));
  });

  app.get('/', async (request, reply) => {
    const locale = pageLocale(request, reply);
    reply.type('text/html; charset=utf-8');
    return uploadPage(await listProfiles(), locale, request.url);
  });

  app.get('/logs', async (request, reply) => {
    const locale = pageLocale(request, reply);
    const logs = await prisma.processingLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200
    });
    reply.type('text/html; charset=utf-8');
    return processingLogsPage(logs, locale, request.url);
  });

  app.post('/jobs', async (request, reply) => {
    const releaseUpload = await admitUpload(app, request);
    const parts = request.parts({ limits: { fileSize: config.maxUploadBytes, files: 1 } });
    const jobId = randomUUID();
    let profileId: string | undefined;
    let originalPath: string | undefined;
    let originalName: string | undefined;
    let fileSizeBytes: number | undefined;
    let reportRetentionDays = clampReportRetentionDays(config.reportRetentionDays);
    let language = resolveLocale(request);
    let jobCreated = false;

    try {
      for await (const part of parts) {
        if (part.type === 'field' && part.fieldname === 'profileId') profileId = String(part.value);
        if (part.type === 'field' && part.fieldname === 'reportRetentionDays') {
          reportRetentionDays = clampReportRetentionDays(part.value);
        }
        if (part.type === 'field' && part.fieldname === 'language') {
          language = normalizeLocale(part.value) ?? language;
        }
        if (part.type === 'file' && part.fieldname === 'file') {
          if (!part.filename.toLowerCase().endsWith('.pdf')) throw app.httpErrors.badRequest('Only PDF files are supported');
          originalName = part.filename;
          originalPath = await saveUploadedPdf(jobId, part);
          fileSizeBytes = (await fs.promises.stat(originalPath)).size;
        }
      }

      if (!profileId || !originalPath) throw app.httpErrors.badRequest('file and profileId are required');
      const profile = await prisma.printProfile.findUnique({ where: { id: profileId } });
      if (!profile) throw app.httpErrors.badRequest('Unknown profileId');

      const job = await prisma.job.create({
        data: { id: jobId, status: 'queued', profileId, originalPath, originalName, reportRetentionDays, language }
      });
      await prisma.processingLog.create({
        data: {
          jobId: job.id,
          fileName: originalName,
          fileSizeBytes,
          browserFingerprint: browserFingerprint(request),
          ip: request.ip,
          userAgent: requestUserAgent(request),
          link: `/jobs/${job.id}`,
          status: 'processing'
        }
      });
      jobCreated = true;
      await enqueuePreflight(job.id);
      const jobAccessCookie = jobAccessCookieHeader(job.id);
      if (jobAccessCookie) reply.header('set-cookie', jobAccessCookie);

      if (request.headers.accept?.includes('text/html')) {
        reply.type('text/html; charset=utf-8');
        return jobCreatedPage(job.id, language, request.url);
      }
      return { jobId: job.id, status: 'queued', reportRetentionDays };
    } catch (error) {
      if (originalPath && !jobCreated) await fs.promises.rm(jobDir(jobId), { recursive: true, force: true });
      if (error instanceof InvalidPdfError) throw app.httpErrors.badRequest(error.message);
      throw error;
    } finally {
      releaseUpload();
    }
  });

  app.get('/jobs/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    if (!request.headers.accept?.includes('application/json')) {
      const locale = pageLocale(request, reply);
      reply.type('text/html; charset=utf-8');
      return jobStatusPage(job, locale, request.url);
    }
    return {
      id: job.id,
      status: job.status,
      profileId: job.profileId,
      error: job.error,
      previewUrl: job.previewPath ? `/jobs/${job.id}/preview` : undefined,
      reportUrl: job.report ? `/jobs/${job.id}/report` : undefined,
      htmlReportUrl: job.report ? (job.shareToken ? `/r/${job.shareToken}` : `/jobs/${job.id}/report.html`) : undefined
    };
  });

  app.get('/jobs/:id/report', async (request) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    assertReportAvailable(app, job);
    return job.report;
  });

  app.get('/jobs/:id/report.html', async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    assertReportAvailable(app, job);
    const share = await ensureShareableJob(job);
    return reply.redirect(`/r/${share.shareToken}`);
  });

  app.get('/r/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const job = await prisma.job.findUnique({ where: { shareToken: token } });
    if (!job) throw app.httpErrors.notFound('Report not found');
    assertReportAvailable(app, job);

    reply.type('text/html; charset=utf-8');
    const report = await enrichReportForHtml(job);
    return renderHtmlReport(report, {
      locale: normalizeLocale((job as { language?: string }).language) ?? 'ru',
      previewUrl: job.previewPath ? `/r/${token}/preview` : undefined,
      shareUrl: `${publicOrigin(request)}/r/${token}`,
      expiresAt: job.reportExpiresAt,
      retentionDays: job.reportRetentionDays,
      issueStatuses: await issueStatusMap(job.id),
      issueStatusEndpoint: hasAuthenticatedAccess(request) ? `/r/${token}/issues/status` : undefined
    });
  });

  app.get('/r/:token/report', async (request) => {
    const { token } = request.params as { token: string };
    const job = await prisma.job.findUnique({ where: { shareToken: token } });
    if (!job) throw app.httpErrors.notFound('Report not found');
    assertReportAvailable(app, job);
    return job.report;
  });

  app.post('/r/:token/issues/status', async (request) => {
    if (!hasAuthenticatedAccess(request)) throw app.httpErrors.unauthorized('Edit access is required');
    const { token } = request.params as { token: string };
    const body = request.body as { issueKey?: unknown; status?: unknown };
    const issueKey = typeof body.issueKey === 'string' ? body.issueKey : '';
    const status = typeof body.status === 'string' ? body.status : '';
    if (!issueKey || !ISSUE_STATUSES.has(status)) throw app.httpErrors.badRequest('Invalid issue status');

    const job = await prisma.job.findUnique({ where: { shareToken: token }, select: { id: true, report: true, reportExpiresAt: true } });
    if (!job) throw app.httpErrors.notFound('Report not found');
    assertReportAvailable(app, job);

    await prisma.reportIssueStatus.upsert({
      where: { jobId_issueKey: { jobId: job.id, issueKey } },
      update: { status },
      create: { jobId: job.id, issueKey, status }
    });
    return { ok: true, issueKey, status };
  });

  app.get('/r/:token/preview', async (request, reply) => {
    const { token } = request.params as { token: string };
    const job = await prisma.job.findUnique({ where: { shareToken: token } });
    if (!job) throw app.httpErrors.notFound('Report not found');
    assertReportAvailable(app, job);
    if (!job.previewPath || !fs.existsSync(job.previewPath)) throw app.httpErrors.notFound('Preview is not ready');
    return reply.type('image/png').send(fs.createReadStream(job.previewPath));
  });

  app.get('/r/:token/pages/:page/preview', async (request, reply) => {
    const { token, page } = request.params as { token: string; page: string };
    const job = await prisma.job.findUnique({ where: { shareToken: token } });
    if (!job) throw app.httpErrors.notFound('Report not found');
    assertReportAvailable(app, job);

    const pageNumber = Number(page);
    if (!Number.isInteger(pageNumber) || pageNumber < 1) throw app.httpErrors.badRequest('Invalid page number');

    const outputPath = pagePreviewPath(job.id, pageNumber);
    if (!fs.existsSync(outputPath)) {
      await generatePagePreview(job.originalPath, outputPath, pageNumber);
    }
    return reply.type('image/png').send(fs.createReadStream(outputPath));
  });

  app.get('/r/:token/images/:imageIndex', async (request, reply) => {
    const { token, imageIndex } = request.params as { token: string; imageIndex: string };
    const job = await prisma.job.findUnique({ where: { shareToken: token } });
    if (!job) throw app.httpErrors.notFound('Report not found');
    assertReportAvailable(app, job);

    const index = Number(imageIndex);
    if (!Number.isInteger(index) || index < 1) throw app.httpErrors.badRequest('Invalid image index');

    let imagePath = imagePathCandidates(job.id, index).find((candidate) => fs.existsSync(candidate));
    if (!imagePath) {
      await extractPdfImages(job.originalPath, imageExtractDir(job.id));
      imagePath = imagePathCandidates(job.id, index).find((candidate) => fs.existsSync(candidate));
    }
    if (!imagePath) throw app.httpErrors.notFound('Image preview is not available');

    const contentType = imagePath.endsWith('.jpg') || imagePath.endsWith('.jpeg') ? 'image/jpeg' : 'image/png';
    return reply.type(contentType).send(fs.createReadStream(imagePath));
  });

  app.get('/jobs/:id/rgb-objects', async (request) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    const signals = await readQdfSignals(job.originalPath);
    return { rgbObjects: signals.rgbObjects };
  });

  app.get('/jobs/:id/preview', async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    if (!job.previewPath || !fs.existsSync(job.previewPath)) throw app.httpErrors.notFound('Preview is not ready');
    return reply.type('image/png').send(fs.createReadStream(job.previewPath));
  });

  app.get('/jobs/:id/pages/:page/preview', async (request, reply) => {
    const { id, page } = request.params as { id: string; page: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');

    const pageNumber = Number(page);
    if (!Number.isInteger(pageNumber) || pageNumber < 1) throw app.httpErrors.badRequest('Invalid page number');

    const outputPath = pagePreviewPath(id, pageNumber);
    if (!fs.existsSync(outputPath)) {
      await generatePagePreview(job.originalPath, outputPath, pageNumber);
    }
    return reply.type('image/png').send(fs.createReadStream(outputPath));
  });

  app.get('/jobs/:id/images/:imageIndex', async (request, reply) => {
    const { id, imageIndex } = request.params as { id: string; imageIndex: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');

    const index = Number(imageIndex);
    if (!Number.isInteger(index) || index < 1) throw app.httpErrors.badRequest('Invalid image index');

    let imagePath = imagePathCandidates(id, index).find((candidate) => fs.existsSync(candidate));
    if (!imagePath) {
      await extractPdfImages(job.originalPath, imageExtractDir(id));
      imagePath = imagePathCandidates(id, index).find((candidate) => fs.existsSync(candidate));
    }
    if (!imagePath) throw app.httpErrors.notFound('Image preview is not available');

    const contentType = imagePath.endsWith('.jpg') || imagePath.endsWith('.jpeg') ? 'image/jpeg' : 'image/png';
    return reply.type(contentType).send(fs.createReadStream(imagePath));
  });

  app.get('/profiles', async (request, reply) => {
    const locale = pageLocale(request, reply);
    reply.type('text/html; charset=utf-8');
    return profilesPage(await listProfiles(), locale, request.url);
  });

  app.get('/profiles/new', async (request, reply) => {
    const locale = pageLocale(request, reply);
    reply.type('text/html; charset=utf-8');
    return newProfilePage(undefined, locale, request.url);
  });

  app.post('/profiles', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const locale = resolveLocale(request);
    try {
      const { slug, config: profileConfig } = buildProfileFromForm(body, locale);
      const uniqueSlug = await uniqueProfileSlug(slug);
      profileConfig.id = uniqueSlug;
      const profile = await createPrintProfile({
        slug: uniqueSlug,
        name: profileConfig.name,
        description: profileConfig.description,
        config: profileConfig
      });
      return reply.redirect(`/profiles/${profile.id}?lang=${locale}`);
    } catch (error) {
      reply.code(400).type('text/html; charset=utf-8');
      return newProfilePage(error instanceof Error ? error.message : locale === 'en' ? 'Could not save profile' : 'Не удалось сохранить профиль', locale, request.url);
    }
  });

  app.post('/profiles/import', async (request, reply) => {
    const locale = resolveLocale(request);
    try {
      const parts = request.parts({ limits: { fileSize: MAX_PROFILE_IMPORT_BYTES, files: 1 } });
      let jsonText: string | undefined;

      for await (const part of parts) {
        if (part.type === 'file' && part.fieldname === 'file') {
          jsonText = await streamText(part.file);
        }
      }

      if (!jsonText) throw app.httpErrors.badRequest('JSON file is required');
      const profileConfig = parseImportedProfileConfig(jsonText);
      const baseSlug = slugifyProfileId(
        typeof profileConfig.id === 'string' && profileConfig.id.trim() ? profileConfig.id : String(profileConfig.name)
      );
      const unique = await uniqueImportedProfileSlug(baseSlug);
      const profileName = unique.duplicate ? `${String(profileConfig.name)} ${unique.suffix}` : String(profileConfig.name);
      const uniqueSlug = unique.slug;
      profileConfig.id = uniqueSlug;
      profileConfig.name = profileName;
      if (!asRecord(profileConfig.locales)[locale]) {
        profileConfig.locales = {
          ...asRecord(profileConfig.locales),
          [locale]: {
            name: profileName,
            description: typeof profileConfig.description === 'string' ? profileConfig.description : undefined
          }
        };
      }

      const profile = await createPrintProfile({
        slug: uniqueSlug,
        name: profileName,
        description: typeof profileConfig.description === 'string' ? profileConfig.description : undefined,
        config: profileConfig as never
      });
      return reply.redirect(`/profiles/${profile.id}?lang=${locale}`);
    } catch (error) {
      reply.code(400).type('text/html; charset=utf-8');
      return (
        profilesPage(await listProfiles(), locale, request.url) +
        `<script>alert(${JSON.stringify(error instanceof Error ? error.message : locale === 'en' ? 'Could not import profile' : 'Не удалось загрузить профиль')});</script>`
      );
    }
  });

  app.post('/profiles/:id/translations', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as Record<string, unknown>;
    const locale = resolveLocale(request);
    const profile = await prisma.printProfile.findUnique({ where: { id } });
    if (!profile) throw app.httpErrors.notFound('Profile not found');

    const config = asRecord(profile.config);
    const existingLocales = asRecord(config.locales);
    const existingRu = asRecord(existingLocales.ru);
    const existingEn = asRecord(existingLocales.en);
    const ruName = optionalTrimmedText(body.ruName) ?? optionalTrimmedText(existingRu.name) ?? profile.name;
    const ruDescription = optionalTrimmedText(body.ruDescription) ?? optionalTrimmedText(existingRu.description) ?? profile.description ?? undefined;
    const enName = optionalTrimmedText(body.enName) ?? optionalTrimmedText(existingEn.name);
    const enDescription = optionalTrimmedText(body.enDescription) ?? optionalTrimmedText(existingEn.description);
    const nextLocales: Record<string, unknown> = {
      ...existingLocales,
      ru: { name: ruName, description: ruDescription }
    };
    if (enName || enDescription) {
      nextLocales.en = { name: enName, description: enDescription };
    }

    await prisma.printProfile.update({
      where: { id },
      data: {
        name: ruName,
        description: ruDescription,
        config: {
          ...config,
          name: ruName,
          description: ruDescription,
          locales: nextLocales
        } as never
      }
    });

    return reply.redirect(`/profiles/${id}?lang=${locale}`);
  });

  app.get('/profiles/:id/json', async (request, reply) => {
    const { id } = request.params as { id: string };
    const profile = await prisma.printProfile.findUnique({ where: { id } });
    if (!profile) throw app.httpErrors.notFound('Profile not found');
    const filename = `${profile.slug || profile.id}.json`.replace(/[^a-z0-9._-]+/gi, '-');
    reply.header('content-disposition', `attachment; filename="${filename}"`);
    return reply.type('application/json; charset=utf-8').send(profile.config);
  });

  app.get('/profiles/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const profile = await prisma.printProfile.findUnique({ where: { id } });
    if (!profile) throw app.httpErrors.notFound('Profile not found');
    const locale = pageLocale(request, reply);
    reply.type('text/html; charset=utf-8');
    return profilePage(profile, locale, request.url);
  });
}
