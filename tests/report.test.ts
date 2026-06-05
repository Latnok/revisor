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
      hasRgb: false,
      hasCmyk: true,
      hasDeviceN: false,
      hasSeparation: false
    };
    const report = buildReport(analysis, { id: 'p', name: 'Profile' }, [], 'file.pdf');
    const html = renderHtmlReport(report, '/jobs/1/preview');
    expect(html).toContain('@media print');
    expect(html).toContain('Preflight отчет');
  });
});
