import { execa } from 'execa';
import { config } from '../../config.js';

const PT_TO_MM = 25.4 / 72;

export type PdfTextWord = {
  page: number;
  text: string;
  xMinMm: number;
  yMinMm: number;
  xMaxMm: number;
  yMaxMm: number;
  pageWidthMm: number;
  pageHeightMm: number;
};

function decodeHtml(value: string): string {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function ptToMm(value: string): number {
  return Math.round(Number(value) * PT_TO_MM * 100) / 100;
}

export function parsePdfTextBboxOutput(stdout: string): PdfTextWord[] {
  const words: PdfTextWord[] = [];
  const pageRegex = /<page\b[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g;
  let pageNumber = 0;

  for (const pageMatch of stdout.matchAll(pageRegex)) {
    pageNumber += 1;
    const pageWidthMm = ptToMm(pageMatch[1]);
    const pageHeightMm = ptToMm(pageMatch[2]);
    const body = pageMatch[3] ?? '';
    const wordRegex = /<word\b[^>]*xMin="([\d.]+)"[^>]*yMin="([\d.]+)"[^>]*xMax="([\d.]+)"[^>]*yMax="([\d.]+)"[^>]*>([\s\S]*?)<\/word>/g;

    for (const wordMatch of body.matchAll(wordRegex)) {
      const text = decodeHtml((wordMatch[5] ?? '').replace(/\s+/g, ' ').trim());
      if (!text) continue;
      words.push({
        page: pageNumber,
        text,
        xMinMm: ptToMm(wordMatch[1]),
        yMinMm: ptToMm(wordMatch[2]),
        xMaxMm: ptToMm(wordMatch[3]),
        yMaxMm: ptToMm(wordMatch[4]),
        pageWidthMm,
        pageHeightMm
      });
    }
  }

  return words;
}

export async function readPdfTextWords(filePath: string): Promise<PdfTextWord[]> {
  const { stdout } = await execa('pdftotext', ['-bbox', filePath, '-'], { timeout: config.pdfToolTimeoutMs });
  return parsePdfTextBboxOutput(stdout);
}
