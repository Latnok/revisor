import { execa } from 'execa';
import { config } from '../../config.js';
import type { PdfFont } from '../types.js';

export function parsePdfFontsOutput(stdout: string): PdfFont[] {
  return stdout
    .split(/\r?\n/)
    .slice(2)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/\s(yes|no)\s+(yes|no)\s+(yes|no)\s+\d+\s+\d+$/);
      const tokens = line.split(/\s+/);
      const embIndex = tokens.findIndex((token, index) => (token === 'yes' || token === 'no') && index > 1);
      return {
        name: tokens[0] ?? 'Unknown',
        type: tokens.slice(1, Math.max(2, embIndex)).join(' ') || undefined,
        embedded: match ? match[1] === 'yes' : line.includes(' yes '),
        subset: match ? match[2] === 'yes' : undefined
      };
    });
}

export async function readPdfFonts(filePath: string): Promise<PdfFont[]> {
  const { stdout } = await execa('pdffonts', [filePath], { timeout: config.pdfToolTimeoutMs });
  return parsePdfFontsOutput(stdout);
}
