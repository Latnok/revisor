import { describe, expect, it } from 'vitest';
import { parsePdfInfoOutput } from '../src/preflight/tools/pdfinfo.js';
import { parsePdfFontsOutput } from '../src/preflight/tools/pdffonts.js';
import { parsePdfImagesOutput } from '../src/preflight/tools/pdfimages.js';
import { parsePdfTextBboxOutput } from '../src/preflight/tools/pdftotext.js';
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

  it('extracts CMYK total ink samples from QDF content operators', () => {
    const signals = extractQdfSignals('7 0 obj stream\n0.9 0.8 0.7 0.5 k\nendstream endobj');
    expect(signals.cmykInkSamples[0]).toMatchObject({
      objectId: '7 0',
      operator: 'k',
      c: 0.9,
      m: 0.8,
      y: 0.7,
      k: 0.5,
      totalPercent: 290
    });
  });

  it('extracts additional QDF preflight signals', () => {
    const signals = extractQdfSignals(`
1 0 obj << /op true >> stream
0 0 0 0 k
0 w
endstream endobj
2 0 obj << /ca 0.5 /BM /Multiply >> endobj
3 0 obj << /Type /OCG /Name (Hidden Guides) >> endobj
4 0 obj << /OCProperties << /D << /OFF [3 0 R] >> >> >> endobj
5 0 obj stream
0.4 0.3 0.3 1 k
endstream endobj
6 0 obj << /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (FOGRA39) >> endobj
7 0 obj stream
/Separation /CutContour
/CutContour cs 1 scn true op 0.5 w 0 0 10 10 re h S
endstream endobj
8 0 obj stream
q 100 0 0 80 10 20 cm /Im1 Do
Q
endstream endobj
<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>`);

    expect(signals.whiteOverprintObjects[0]).toMatchObject({ objectId: '1 0' });
    expect(signals.transparencyObjects[0]).toMatchObject({ objectId: '2 0' });
    expect(signals.optionalContentGroups[0]).toEqual({ objectId: '3 0', name: 'Hidden Guides', hidden: true });
    expect(signals.lineWidthSamples[0]).toMatchObject({ objectId: '1 0', widthPt: 0, widthMm: 0 });
    expect(signals.richBlackSamples[0]).toMatchObject({ objectId: '5 0', k: 1 });
    expect(signals.outputIntents[0]).toMatchObject({ objectId: '6 0', outputConditionIdentifier: 'FOGRA39' });
    expect(signals.pdfXStandards).toContain('PDF/X-4');
    expect(signals.spotUsages[0]).toMatchObject({ objectId: '7 0', name: 'CutContour', hasVectorOps: true, hasClosePath: true });
    expect(signals.vectorBounds[0]).toMatchObject({ objectId: '7 0', widthMm: 3.53, heightMm: 3.53 });
    expect(signals.placedImages[0]).toMatchObject({ objectId: '8 0', widthMm: 35.28, heightMm: 28.22 });
    expect(signals.hasTransparency).toBe(true);
    expect(signals.hasOutputIntent).toBe(true);
  });

  it('parses pdftotext bbox words in millimeters', () => {
    const words = parsePdfTextBboxOutput(`<doc><page width="255.12" height="141.73"><word xMin="1.00" yMin="10.00" xMax="20.00" yMax="18.00">Name</word></page></doc>`);
    expect(words[0]).toMatchObject({ page: 1, text: 'Name' });
    expect(words[0].xMinMm).toBeCloseTo(0.35, 1);
    expect(words[0].pageWidthMm).toBeCloseTo(90, 0);
  });
});
