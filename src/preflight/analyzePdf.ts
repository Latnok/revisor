import type { PdfAnalysis } from './types.js';
import { readPdfInfo } from './tools/pdfinfo.js';
import { readPdfFonts } from './tools/pdffonts.js';
import { readPdfImages } from './tools/pdfimages.js';
import { readQdfSignals } from './tools/qpdf.js';

export async function analyzePdf(filePath: string): Promise<PdfAnalysis> {
  const [info, fonts, images, qdf] = await Promise.all([
    readPdfInfo(filePath),
    readPdfFonts(filePath),
    readPdfImages(filePath),
    readQdfSignals(filePath)
  ]);

  return {
    info,
    fonts,
    images,
    ...qdf
  };
}
