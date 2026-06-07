import { execa } from 'execa';
import { config } from '../../config.js';
import type { PdfImage } from '../types.js';

export function parsePdfImagesOutput(stdout: string): PdfImage[] {
  return stdout
    .split(/\r?\n/)
    .slice(2)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split(/\s+/);
      const objectNumber = parts[10];
      const objectGeneration = parts[11];
      return {
        index: index + 1,
        page: Number(parts[0] ?? 1),
        widthPx: Number(parts[3] ?? 0),
        heightPx: Number(parts[4] ?? 0),
        color: parts[5],
        bitsPerComponent: Number.isFinite(Number(parts[7])) ? Number(parts[7]) : undefined,
        encoding: parts[8],
        objectId: objectNumber && objectGeneration ? `${objectNumber} ${objectGeneration}` : undefined,
        xPpi: Number.isFinite(Number(parts[12])) ? Number(parts[12]) : undefined,
        yPpi: Number.isFinite(Number(parts[13])) ? Number(parts[13]) : undefined
      };
    });
}

export async function readPdfImages(filePath: string): Promise<PdfImage[]> {
  const { stdout } = await execa('pdfimages', ['-list', filePath], { timeout: config.pdfToolTimeoutMs });
  return parsePdfImagesOutput(stdout);
}
