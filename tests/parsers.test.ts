import { describe, expect, it } from 'vitest';
import { parsePdfInfoOutput } from '../src/preflight/tools/pdfinfo.js';
import { parsePdfFontsOutput } from '../src/preflight/tools/pdffonts.js';
import { parsePdfImagesOutput } from '../src/preflight/tools/pdfimages.js';
import { extractQdfSignals } from '../src/preflight/tools/qpdf.js';

describe('PDF tool parsers', () => {
  it('parses pdfinfo boxes and page size', () => {
    const info = parsePdfInfoOutput(`Pages:           2
Page size:       595.28 x 841.89 pts (A4)
MediaBox:            0.00     0.00   595.28   841.89
TrimBox:            10.00    10.00   585.28   831.89
BleedBox:            2.00     2.00   593.28   839.89`);

    expect(info.pageCount).toBe(2);
    expect(info.pages[0].widthMm).toBeCloseTo(210, 0);
    expect(info.pages[0].trimBox?.x0).toBeCloseTo(3.53, 1);
  });

  it('parses pdffonts embedding status', () => {
    const fonts = parsePdfFontsOutput(`name                                 type              encoding         emb sub uni object ID
------------------------------------ ----------------- ---------------- --- --- --- ---------
ABCDEE+Inter-Regular                 TrueType          WinAnsi          yes yes yes     10  0
Helvetica                            Type 1            Standard         no  no  no      11  0`);

    expect(fonts).toHaveLength(2);
    expect(fonts[0].embedded).toBe(true);
    expect(fonts[1].embedded).toBe(false);
  });

  it('parses pdfimages dpi columns', () => {
    const images = parsePdfImagesOutput(`page   num  type   width height color comp bpc  enc interp  object ID x-ppi y-ppi size ratio
--------------------------------------------------------------------------------------------
1      0    image   800   600    rgb     3   8  image  no        12  0   72    96  10K  1.0`);

    expect(images[0]).toMatchObject({ index: 1, page: 1, widthPx: 800, heightPx: 600, objectId: '12 0', xPpi: 72, yPpi: 96 });
  });

  it('extracts color spaces and spot names from QDF text', () => {
    const signals = extractQdfSignals('/DeviceRGB /DeviceCMYK /Separation /CutContour /DeviceN [/White /Dieline]');
    expect(signals.hasRgb).toBe(true);
    expect(signals.spotColors).toEqual(['CutContour', 'Dieline', 'White']);
  });

  it('decodes escaped PDF spot names and hides technical pseudo-colors', () => {
    const signals = extractQdfSignals('/Separation /Cut#20Contour /DeviceN [/White#20Ink /All /None]');
    expect(signals.spotColors).toEqual(['Cut Contour', 'White Ink']);
  });

  it('extracts RGB object ids from QDF objects', () => {
    const signals = extractQdfSignals('12 0 obj << /ColorSpace /DeviceRGB >> endobj');
    expect(signals.rgbObjects).toEqual([{ objectId: '12 0', context: '<< /ColorSpace /DeviceRGB >>' }]);
  });
});
