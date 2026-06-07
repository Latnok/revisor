import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { MultipartFile } from '@fastify/multipart';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/config.js';
import { InvalidPdfError, originalPdfPath, saveUploadedPdf } from '../src/storage/localStorage.js';

let previousUploadDir: string;
let tempUploadDir: string;

beforeEach(async () => {
  previousUploadDir = config.uploadDir;
  tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'prepress-storage-test-'));
  config.uploadDir = tempUploadDir;
});

afterEach(async () => {
  config.uploadDir = previousUploadDir;
  await fs.rm(tempUploadDir, { recursive: true, force: true });
});

describe('local storage', () => {
  it('streams uploaded PDFs to the job original path', async () => {
    const upload = {
      file: Readable.from([Buffer.from('%PDF-1.7\n')])
    } as unknown as MultipartFile;

    const outputPath = await saveUploadedPdf('job-1', upload);

    expect(outputPath).toBe(originalPdfPath('job-1'));
    await expect(fs.readFile(outputPath, 'utf8')).resolves.toBe('%PDF-1.7\n');
  });

  it('rejects uploads without a PDF signature', async () => {
    const upload = {
      file: Readable.from([Buffer.from('not a pdf')])
    } as unknown as MultipartFile;

    await expect(saveUploadedPdf('job-2', upload)).rejects.toBeInstanceOf(InvalidPdfError);
  });
});
