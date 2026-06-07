import { execa } from 'execa';
import { config } from '../../config.js';
import type { Box, PdfInfo } from '../types.js';

const PT_TO_MM = 25.4 / 72;

function ptToMm(value: number): number {
  return Math.round(value * PT_TO_MM * 100) / 100;
}

function parseBox(line: string): Box | undefined {
  const numbers = line.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
  if (!numbers || numbers.length < 4) return undefined;
  const [x0, y0, x1, y1] = numbers.slice(-4);
  return { x0: ptToMm(x0), y0: ptToMm(y0), x1: ptToMm(x1), y1: ptToMm(y1) };
}

function parseInfoField(stdout: string, name: string): string | undefined {
  return stdout.match(new RegExp(`^${name}:\\s+(.+)$`, 'm'))?.[1]?.trim();
}

export function parsePdfInfoOutput(stdout: string): PdfInfo {
  const pageCount = Number(stdout.match(/^Pages:\s+(\d+)/m)?.[1] ?? 1);
  const sizeMatch = stdout.match(/^Page size:\s+([\d.]+)\s+x\s+([\d.]+)\s+pts/m);
  const widthMm = sizeMatch ? ptToMm(Number(sizeMatch[1])) : 0;
  const heightMm = sizeMatch ? ptToMm(Number(sizeMatch[2])) : 0;

  const mediaBox = stdout.match(/^MediaBox:\s+(.+)$/m)?.[0];
  const cropBox = stdout.match(/^CropBox:\s+(.+)$/m)?.[0];
  const trimBox = stdout.match(/^TrimBox:\s+(.+)$/m)?.[0];
  const bleedBox = stdout.match(/^BleedBox:\s+(.+)$/m)?.[0];

  const page = {
    page: 1,
    widthMm,
    heightMm,
    mediaBox: mediaBox ? parseBox(mediaBox) : undefined,
    cropBox: cropBox ? parseBox(cropBox) : undefined,
    trimBox: trimBox ? parseBox(trimBox) : undefined,
    bleedBox: bleedBox ? parseBox(bleedBox) : undefined
  };

  return {
    pageCount,
    pdfVersion: parseInfoField(stdout, 'PDF version'),
    tagged: parseInfoField(stdout, 'Tagged')?.toLowerCase() === 'yes',
    metadata: {
      title: parseInfoField(stdout, 'Title'),
      subject: parseInfoField(stdout, 'Subject'),
      author: parseInfoField(stdout, 'Author'),
      creator: parseInfoField(stdout, 'Creator'),
      producer: parseInfoField(stdout, 'Producer'),
      creationDate: parseInfoField(stdout, 'CreationDate'),
      modDate: parseInfoField(stdout, 'ModDate')
    },
    pages: Array.from({ length: pageCount }, (_, index) => ({ ...page, page: index + 1 }))
  };
}

export async function readPdfInfo(filePath: string): Promise<PdfInfo> {
  const { stdout } = await execa('pdfinfo', ['-box', filePath], { timeout: config.pdfToolTimeoutMs });
  return parsePdfInfoOutput(stdout);
}
