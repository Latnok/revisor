import fs from 'node:fs/promises';
import path from 'node:path';
import { execa } from 'execa';
import { config } from '../../config.js';

export async function generatePreview(inputPath: string, outputPath: string): Promise<void> {
  await generatePagePreview(inputPath, outputPath, 1);
}

export async function generatePagePreview(inputPath: string, outputPath: string, page: number): Promise<void> {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const prefix = outputPath.replace(/\.png$/i, '');
  await execa('pdftoppm', ['-png', '-f', String(page), '-l', String(page), '-singlefile', inputPath, prefix], {
    timeout: config.pdfToolTimeoutMs
  });
}
