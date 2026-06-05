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
  hasRgb: true,
  hasCmyk: false,
  hasDeviceN: false,
  hasSeparation: false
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
      dieline: { spotNames: ['Dieline'] }
    };

    const codes = runChecks(analysis, profile).map((issue) => issue.code);
    expect(codes).toContain('FONT_NOT_EMBEDDED');
    expect(codes).toContain('LOW_IMAGE_DPI');
    expect(codes).toContain('RGB_OBJECTS_FOUND');
    expect(codes).toContain('CUT_CONTOUR_MISSING');
    expect(codes).toContain('DIELINE_MISSING');
    expect(codes).toContain('BLEED_TOO_SMALL');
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
});
