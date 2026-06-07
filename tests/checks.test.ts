import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/preflight/runChecks.js';
import type { PdfAnalysis, ProfileConfig } from '../src/preflight/types.js';

const analysis: PdfAnalysis = {
  info: {
    pageCount: 1,
    pages: [
      {
        page: 1,
        widthMm: 210,
        heightMm: 297,
        trimBox: { x0: 3, y0: 3, x1: 207, y1: 294 },
        bleedBox: { x0: 1, y0: 1, x1: 209, y1: 296 }
      }
    ]
  },
  fonts: [{ name: 'Helvetica', embedded: false }],
  images: [{ index: 1, page: 1, widthPx: 800, heightPx: 600, xPpi: 72, yPpi: 72, objectId: '12 0' }],
  colorSpaces: ['DeviceRGB'],
  spotColors: [],
  rgbObjects: [{ objectId: '42 0', context: '/ColorSpace /DeviceRGB' }],
  cmykInkSamples: [],
  pdfXStandards: [],
  outputIntents: [],
  vectorBounds: [],
  placedImages: [],
  spotUsages: [],
  hiddenObjects: [],
  whiteOverprintObjects: [],
  transparencyObjects: [],
  optionalContentGroups: [],
  lineWidthSamples: [],
  richBlackSamples: [],
  hasRgb: true,
  hasCmyk: false,
  hasDeviceN: false,
  hasSeparation: false,
  hasTransparency: false,
  hasOutputIntent: false
};

describe('runChecks', () => {
  it('emits required MVP issue codes', () => {
    const profile: ProfileConfig = {
      id: 'test',
      name: 'Test',
      bleed: { requiredMm: 3 },
      colors: { forbidRgb: true },
      fonts: { mustBeEmbedded: true },
      images: { minDpi: 250 },
      cutContour: { required: true, spotNames: ['CutContour'] },
      technicalLayers: { required: ['Dieline'] },
      dieline: { spotNames: ['Dieline'] },
      pages: { allowedMultiples: [2, 4] }
    };

    const codes = runChecks(analysis, profile).map((issue) => issue.code);
    expect(codes).toContain('FONT_NOT_EMBEDDED');
    expect(codes).toContain('LOW_IMAGE_DPI');
    expect(codes).toContain('RGB_OBJECTS_FOUND');
    expect(codes).toContain('CUT_CONTOUR_MISSING');
    expect(codes).toContain('DIELINE_MISSING');
    expect(codes).toContain('BLEED_TOO_SMALL');
    expect(codes).toContain('PAGE_COUNT_MULTIPLE_MISMATCH');
  });

  it('flags total CMYK ink over the profile limit', () => {
    const profile: ProfileConfig = {
      id: 'flexo',
      name: 'Flexo',
      colors: { maxTotalInkPercent: 280 }
    };
    const cmykAnalysis: PdfAnalysis = {
      ...analysis,
      colorSpaces: ['DeviceCMYK'],
      rgbObjects: [],
      cmykInkSamples: [
        {
          objectId: '7 0',
          operator: 'k',
          c: 0.9,
          m: 0.8,
          y: 0.7,
          k: 0.5,
          totalPercent: 290,
          isText: false,
          context: '0.9 0.8 0.7 0.5 k'
        }
      ],
      hasRgb: false,
      hasCmyk: true
    };

    const issues = runChecks(cmykAnalysis, profile);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'TOTAL_INK_LIMIT_EXCEEDED',
      expected: { maxTotalInkPercent: 280 },
      actual: { maxFound: 290 }
    });
  });

  it('flags page size mismatch for fixed-format profiles', () => {
    const profile: ProfileConfig = {
      id: 'business-card',
      name: 'Business Card',
      page: { widthMm: 90, heightMm: 50, toleranceMm: 1 }
    };

    const issues = runChecks(analysis, profile);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'PAGE_SIZE_MISMATCH',
      expected: { widthMm: 90, heightMm: 50, toleranceMm: 1 }
    });
  });

  it('flags RGB images even when QDF does not expose RGB objects', () => {
    const profile: ProfileConfig = {
      id: 'test',
      name: 'Test',
      colors: { forbidRgb: true }
    };
    const rgbImageAnalysis: PdfAnalysis = {
      ...analysis,
      images: [{ index: 2, page: 1, widthPx: 1200, heightPx: 900, xPpi: 300, yPpi: 300, color: 'rgb' }],
      colorSpaces: [],
      rgbObjects: [],
      hasRgb: false
    };

    const issues = runChecks(rgbImageAnalysis, profile);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'RGB_OBJECTS_FOUND',
      actual: {
        rgbImages: [{ imageIndex: 2, page: 1, widthPx: 1200, heightPx: 900, xPpi: 300, yPpi: 300 }]
      }
    });
  });

  it('flags white overprint, transparency, hidden layers and thin lines', () => {
    const profile: ProfileConfig = {
      id: 'print',
      name: 'Print',
      lines: { minWidthMm: 0.2, flagHairlines: true },
      effects: {
        forbidWhiteOverprint: true,
        warnTransparency: true,
        forbidHiddenLayers: true,
        warnHiddenObjects: true
      }
    };
    const richAnalysis: PdfAnalysis = {
      ...analysis,
      whiteOverprintObjects: [{ objectId: '1 0', context: '/op true 0 0 0 0 k' }],
      transparencyObjects: [{ objectId: '2 0', context: '/ca 0.5' }],
      optionalContentGroups: [{ objectId: '3 0', name: 'Unused', hidden: true }],
      lineWidthSamples: [{ objectId: '4 0', widthPt: 0, widthMm: 0, context: '0 w' }],
      hiddenObjects: [{ objectId: '5 0', reason: 'zero alpha', context: '/ca 0' }],
      hasTransparency: true
    };

    const codes = runChecks(richAnalysis, profile).map((issue) => issue.code);
    expect(codes).toContain('WHITE_OVERPRINT_FOUND');
    expect(codes).toContain('TRANSPARENCY_FOUND');
    expect(codes).toContain('HIDDEN_LAYERS_FOUND');
    expect(codes).toContain('HIDDEN_OBJECTS_FOUND');
    expect(codes).toContain('HAIRLINE_OR_THIN_LINE_FOUND');
  });

  it('flags rich black samples when K100 is required', () => {
    const profile: ProfileConfig = {
      id: 'print',
      name: 'Print',
      black: { warnRichBlack: true, requireK100: true }
    };
    const richAnalysis: PdfAnalysis = {
      ...analysis,
      richBlackSamples: [
        {
          objectId: '9 0',
          operator: 'k',
          c: 0.4,
          m: 0.3,
          y: 0.3,
          k: 1,
          totalPercent: 200,
          isText: true,
          context: '0.4 0.3 0.3 1 k'
        }
      ]
    };

    expect(runChecks(richAnalysis, profile).map((issue) => issue.code)).toContain('RICH_BLACK_TEXT_FOUND');
  });

  it('flags required special finishes', () => {
    const profile: ProfileConfig = {
      id: 'packaging',
      name: 'Packaging',
      specialFinishes: { required: ['White', 'Foil'] },
      whiteInk: { spotNames: ['White'], mustBeSpot: true }
    };
    const spotAnalysis: PdfAnalysis = {
      ...analysis,
      spotColors: ['White']
    };

    const codes = runChecks(spotAnalysis, profile).map((issue) => issue.code);
    expect(codes).toContain('SPECIAL_FINISH_MISSING');
    expect(codes).toContain('SPECIAL_FINISHES_FOUND');
    expect(codes).not.toContain('WHITE_INK_SPOT_MISSING');
  });

  it('flags missing PDF/X and output intent when required', () => {
    const profile: ProfileConfig = {
      id: 'print',
      name: 'Print',
      pdf: { requirePdfX: true, allowedStandards: ['PDF/X-1a', 'PDF/X-4'], requireOutputIntent: true }
    };

    const codes = runChecks(analysis, profile).map((issue) => issue.code);
    expect(codes).toContain('PDFX_STANDARD_MISSING');
    expect(codes).toContain('OUTPUT_INTENT_MISSING');
  });

  it('checks cut contour vector, overprint and closed path signals', () => {
    const profile: ProfileConfig = {
      id: 'cut',
      name: 'Cut',
      cutContour: {
        required: true,
        spotNames: ['CutContour'],
        mustBeVector: true,
        mustOverprint: true,
        mustBeClosed: true
      }
    };
    const cutAnalysis: PdfAnalysis = {
      ...analysis,
      spotColors: ['CutContour'],
      spotUsages: [
        {
          objectId: '8 0',
          name: 'CutContour',
          hasVectorOps: false,
          hasPaintOps: true,
          hasClosePath: false,
          hasOverprint: false,
          hasImageOps: true,
          context: '/CutContour cs /Im1 Do'
        }
      ]
    };

    const codes = runChecks(cutAnalysis, profile).map((issue) => issue.code);
    expect(codes).toContain('CUT_CONTOUR_NOT_VECTOR');
    expect(codes).toContain('CUT_CONTOUR_OVERPRINT_MISSING');
    expect(codes).toContain('CUT_CONTOUR_NOT_CLOSED');
  });

  it('checks bleed content and safe geometry samples', () => {
    const profile: ProfileConfig = {
      id: 'print',
      name: 'Print',
      bleed: { requiredMm: 3 },
      safeMargin: { requiredMm: 5 }
    };
    const geometryAnalysis: PdfAnalysis = {
      ...analysis,
      vectorBounds: [{ objectId: '9 0', xMm: 4, yMm: 10, widthMm: 20, heightMm: 20, context: 'rect' }]
    };

    const codes = runChecks(geometryAnalysis, profile).map((issue) => issue.code);
    expect(codes).toContain('BLEED_CONTENT_NOT_DETECTED');
    expect(codes).toContain('SAFE_MARGIN_OBJECT_TOO_CLOSE');
  });
});
