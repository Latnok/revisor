import { createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { MultipartFile } from '@fastify/multipart';
import { config } from '../config.js';

export class InvalidPdfError extends Error {
  constructor() {
    super('Uploaded file is not a valid PDF');
  }
}

export function jobDir(jobId: string): string {
  return path.join(config.uploadDir, jobId);
}

export function originalPdfPath(jobId: string): string {
  return path.join(jobDir(jobId), 'original.pdf');
}

export function previewPath(jobId: string): string {
  return path.join(jobDir(jobId), 'preview.png');
}

export function pagePreviewPath(jobId: string, page: number): string {
  return path.join(jobDir(jobId), 'pages', `page-${page}.png`);
}

export function imageExtractDir(jobId: string): string {
  return path.join(jobDir(jobId), 'images');
}

export function imagePathCandidates(jobId: string, imageIndex: number): string[] {
  const zeroBased = Math.max(0, imageIndex - 1);
  const padded = String(zeroBased).padStart(3, '0');
  const base = path.join(imageExtractDir(jobId), `image-${padded}`);
  return ['.png', '.jpg', '.jpeg', '.ppm', '.pbm'].map((extension) => `${base}${extension}`);
}

export async function saveUploadedPdf(jobId: string, file: MultipartFile): Promise<string> {
  const outputPath = originalPdfPath(jobId);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await pipeline(file.file, createWriteStream(outputPath));

  const handle = await fs.open(outputPath, 'r');
  try {
    const buffer = Buffer.alloc(5);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead !== buffer.length || buffer.toString('ascii') !== '%PDF-') {
      throw new InvalidPdfError();
    }
  } finally {
    await handle.close();
  }

  return outputPath;
}
