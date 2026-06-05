import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { prisma } from '../db.js';
import { enqueuePreflight } from '../queue/preflightQueue.js';
import { renderHtmlReport } from '../reports/renderHtmlReport.js';
import { buildProfileFromForm } from '../profiles/profileForm.js';
import { createPrintProfile, listProfiles } from '../profiles/loadProfile.js';
import { jobCreatedPage, jobStatusPage, newProfilePage, profilePage, profilesPage, uploadPage } from './html.js';
import { config } from '../config.js';
import { extractPdfImages } from '../preflight/tools/extractImages.js';
import { generatePagePreview } from '../preflight/tools/preview.js';
import { readPdfImages } from '../preflight/tools/pdfimages.js';
import { readQdfSignals } from '../preflight/tools/qpdf.js';
import { imageExtractDir, imagePathCandidates, jobDir, pagePreviewPath, saveUploadedPdf } from '../storage/localStorage.js';

async function uniqueProfileSlug(baseSlug: string): Promise<string> {
  let slug = baseSlug;
  let suffix = 2;
  while (await prisma.printProfile.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return slug;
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

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/', async (_request, reply) => {
    reply.type('text/html; charset=utf-8');
    return uploadPage(await listProfiles());
  });

  app.post('/jobs', async (request, reply) => {
    const parts = request.parts({ limits: { fileSize: config.maxUploadBytes, files: 1 } });
    const jobId = randomUUID();
    let profileId: string | undefined;
    let originalPath: string | undefined;
    let originalName: string | undefined;
    let jobCreated = false;

    try {
      for await (const part of parts) {
        if (part.type === 'field' && part.fieldname === 'profileId') profileId = String(part.value);
        if (part.type === 'file' && part.fieldname === 'file') {
          if (!part.filename.toLowerCase().endsWith('.pdf')) throw app.httpErrors.badRequest('Only PDF files are supported');
          originalName = part.filename;
          originalPath = await saveUploadedPdf(jobId, part);
        }
      }

      if (!profileId || !originalPath) throw app.httpErrors.badRequest('file and profileId are required');
      const profile = await prisma.printProfile.findUnique({ where: { id: profileId } });
      if (!profile) throw app.httpErrors.badRequest('Unknown profileId');

      const job = await prisma.job.create({
        data: { id: jobId, status: 'queued', profileId, originalPath, originalName }
      });
      jobCreated = true;
      await enqueuePreflight(job.id);

      if (request.headers.accept?.includes('text/html')) {
        reply.type('text/html; charset=utf-8');
        return jobCreatedPage(job.id);
      }
      return { jobId: job.id, status: 'queued' };
    } catch (error) {
      if (originalPath && !jobCreated) await fs.promises.rm(jobDir(jobId), { recursive: true, force: true });
      throw error;
    }
  });

  app.get('/jobs/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    if (!request.headers.accept?.includes('application/json')) {
      reply.type('text/html; charset=utf-8');
      return jobStatusPage(job);
    }
    return {
      id: job.id,
      status: job.status,
      profileId: job.profileId,
      error: job.error,
      previewUrl: job.previewPath ? `/jobs/${job.id}/preview` : undefined,
      reportUrl: job.report ? `/jobs/${job.id}/report` : undefined,
      htmlReportUrl: job.report ? `/jobs/${job.id}/report.html` : undefined
    };
  });

  app.get('/jobs/:id/report', async (request) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    if (!job.report) throw app.httpErrors.notFound('Report is not ready');
    return job.report;
  });

  app.get('/jobs/:id/report.html', async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw app.httpErrors.notFound('Job not found');
    if (!job.report) throw app.httpErrors.notFound('Report is not ready');
    reply.type('text/html; charset=utf-8');
    const report = await enrichReportForHtml(job);
    return renderHtmlReport(report, job.previewPath ? `/jobs/${id}/preview` : undefined);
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

  app.get('/profiles', async (_request, reply) => {
    reply.type('text/html; charset=utf-8');
    return profilesPage(await listProfiles());
  });

  app.get('/profiles/new', async (_request, reply) => {
    reply.type('text/html; charset=utf-8');
    return newProfilePage();
  });

  app.post('/profiles', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    try {
      const { slug, config: profileConfig } = buildProfileFromForm(body);
      const uniqueSlug = await uniqueProfileSlug(slug);
      profileConfig.id = uniqueSlug;
      const profile = await createPrintProfile({
        slug: uniqueSlug,
        name: profileConfig.name,
        description: profileConfig.description,
        config: profileConfig
      });
      return reply.redirect(`/profiles/${profile.id}`);
    } catch (error) {
      reply.code(400).type('text/html; charset=utf-8');
      return newProfilePage(error instanceof Error ? error.message : 'Не удалось сохранить профиль');
    }
  });

  app.get('/profiles/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const profile = await prisma.printProfile.findUnique({ where: { id } });
    if (!profile) throw app.httpErrors.notFound('Profile not found');
    reply.type('text/html; charset=utf-8');
    return profilePage(profile);
  });
}
