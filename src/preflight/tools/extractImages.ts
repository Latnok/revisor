import fs from 'node:fs/promises';
import path from 'node:path';
import { execa } from 'execa';
import { config } from '../../config.js';

export async function extractPdfImages(inputPath: string, outputDir: string): Promise<void> {
  await fs.mkdir(outputDir, { recursive: true });
  await execa('pdfimages', ['-png', inputPath, path.join(outputDir, 'image')], { timeout: config.pdfToolTimeoutMs });
}
