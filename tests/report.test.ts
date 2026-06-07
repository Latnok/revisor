import { describe, expect, it } from 'vitest';
import { buildReport } from '../src/reports/buildReport.js';
import { escapeHtml, renderHtmlReport } from '../src/reports/renderHtmlReport.js';
import type { PdfAnalysis } from '../src/preflight/types.js';

describe('reports', () => {
  it('escapes html', () => {
    expect(escapeHtml('<script>"x"</script>')).toBe('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  });

  it('renders printable html report', () => {
    const analysis: PdfAnalysis = {
      info: { pageCount: 1, pages: [{ page: 1, widthMm: 210, heightMm: 297 }] },
      fonts: [],
      images: [],
      colorSpaces: ['DeviceCMYK'],
      spotColors: ['CutContour'],
      rgbObjects: [],
      cmykInkSamples: [],
      pdfXStandards: ['PDF/X-4'],
      outputIntents: [{ objectId: '1 0', subtype: 'GTS_PDFX', outputConditionIdentifier: 'FOGRA39', context: '/OutputIntent' }],
      vectorBounds: [],
      placedImages: [],
      spotUsages: [],
      hiddenObjects: [],
      whiteOverprintObjects: [],
      transparencyObjects: [],
      optionalContentGroups: [],
      lineWidthSamples: [],
      richBlackSamples: [],
      hasRgb: false,
      hasCmyk: true,
      hasDeviceN: false,
      hasSeparation: false,
      hasTransparency: false,
      hasOutputIntent: true
    };
    const report = buildReport(analysis, { id: 'p', name: 'Profile' }, [], 'file.pdf');
    expect(report.printStatus).toBe('OK');
    const html = renderHtmlReport(report, '/jobs/1/preview');
    expect(html).toContain('@media print');
    expect(html).toContain('Preflight отчет');
  });
});
