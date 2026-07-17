import { describe, expect, it } from 'vitest';
import { buildReport } from '../src/reports/buildReport.js';
import { escapeHtml, renderHtmlReport } from '../src/reports/renderHtmlReport.js';
import type { PdfAnalysis } from '../src/preflight/types.js';

function baseAnalysis(overrides: Partial<PdfAnalysis> = {}): PdfAnalysis {
  return {
    info: { pageCount: 1, pages: [{ page: 1, widthMm: 210, heightMm: 297 }] },
    fonts: [],
    images: [],
    colorSpaces: ['DeviceCMYK'],
    spotColors: [],
    rgbObjects: [],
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
    hasRgb: false,
    hasCmyk: true,
    hasDeviceN: false,
    hasSeparation: false,
    hasTransparency: false,
    hasOutputIntent: false,
    ...overrides
  };
}

describe('reports', () => {
  it('escapes html', () => {
    expect(escapeHtml('<script>"x"</script>')).toBe('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  });

  it('renders printable html report', () => {
    const report = buildReport(
      baseAnalysis({
        spotColors: ['CutContour'],
        pdfXStandards: ['PDF/X-4'],
        outputIntents: [{ objectId: '1 0', subtype: 'GTS_PDFX', outputConditionIdentifier: 'FOGRA39', context: '/OutputIntent' }],
        hasOutputIntent: true
      }),
      { id: 'p', name: 'Profile' },
      [],
      'file.pdf'
    );

    expect(report.printStatus).toBe('OK');
    const html = renderHtmlReport(report, '/jobs/1/preview');
    expect(html).toContain('@media print');
    expect(html).toContain('Preflight отчет');
  });

  it('renders English report chrome when locale is en', () => {
    const report = buildReport(baseAnalysis(), { id: 'p', name: 'English profile' }, [], 'file.pdf');
    const html = renderHtmlReport(report, { locale: 'en', previewUrl: '/jobs/1/preview' });

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('Preflight report');
    expect(html).toContain('Check passed');
    expect(html).toContain('Errors');
  });

  it('adds confidence levels to report issues', () => {
    const report = buildReport(
      baseAnalysis(),
      { id: 'p', name: 'Profile' },
      [
        { code: 'LOW_IMAGE_DPI', severity: 'warning', title: 'Low DPI', message: 'Low DPI.' },
        { code: 'SAFE_MARGIN_TEXT_TOO_CLOSE', severity: 'warning', title: 'Safe margin', message: 'Too close.' },
        { code: 'RGB_OBJECTS_FOUND', severity: 'error', title: 'RGB', message: 'RGB.' }
      ],
      'file.pdf'
    );

    expect(report.issues.map((issue) => issue.confidence)).toEqual(['high', 'low', 'medium']);
    expect(renderHtmlReport(report, { locale: 'en' })).toContain('confidence: heuristic');
  });

  it('renders known issue messages in English', () => {
    const report = buildReport(
      baseAnalysis(),
      { id: 'p', name: 'English profile' },
      [
        {
          code: 'LOW_IMAGE_DPI',
          severity: 'warning',
          title: 'Низкое разрешение изображения #1',
          message: 'Страница 1',
          actual: { imageIndex: 1, page: 1, widthPx: 400, heightPx: 300, xPpi: 72, yPpi: 72 },
          expected: { minDpi: 250 },
          fixHint: 'Замените изображение.'
        },
        {
          code: 'RGB_OBJECTS_FOUND',
          severity: 'error',
          title: 'В макете есть RGB-объекты',
          message: 'PDF содержит RGB-объекты.',
          fixHint: 'Преобразуйте RGB.'
        },
        {
          code: 'BLEED_TOO_SMALL',
          severity: 'error',
          title: 'Недостаточный вылет',
          message: 'На странице 1 вылет меньше 3 мм.',
          actual: { page: 1 },
          expected: { requiredMm: 3 },
          fixHint: 'Увеличьте bleed.'
        },
        {
          code: 'SAFE_MARGIN_TEXT_TOO_CLOSE',
          severity: 'warning',
          title: 'Текст слишком близко к краю реза',
          message: 'На странице 1 найден текст близко к краю.',
          actual: { page: 1 },
          expected: { requiredMm: 1 },
          fixHint: 'Сдвиньте текст.'
        },
        {
          code: 'TOTAL_INK_LIMIT_EXCEEDED',
          severity: 'error',
          title: 'Превышена сумма красок CMYK',
          message: 'В PDF найдены CMYK-объекты.',
          actual: { maxFound: 340 },
          expected: { maxTotalInkPercent: 280 },
          fixHint: 'Уменьшите TAC.'
        },
        {
          code: 'DIELINE_MISSING',
          severity: 'error',
          title: 'Не найден штамп/контур высечки',
          message: 'PDF должен содержать spot color для Dieline.',
          expected: { spotNames: ['Dieline', 'DieCut'] },
          fixHint: 'Добавьте контур.'
        },
        {
          code: 'PDFX_STANDARD_MISSING',
          severity: 'warning',
          title: 'PDF/X standard not detected',
          message: 'The profile expects PDF/X.',
          expected: { allowedStandards: ['PDF/X-4'] },
          fixHint: 'Export PDF/X.'
        },
        {
          code: 'CUT_CONTOUR_MISSING',
          severity: 'error',
          title: 'Cut contour is missing',
          message: 'PDF must contain a cut contour spot color.',
          expected: { spotNames: ['CutContour'] },
          fixHint: 'Add cut contour.'
        }
      ],
      'file.pdf'
    );

    const html = renderHtmlReport(report, { locale: 'en', previewUrl: '/jobs/1/preview' });

    expect(html).toContain('Image #1 on page 1 is not sharp enough for print');
    expect(html).toContain('The layout contains RGB objects');
    expect(html).toContain('Bleed is too small');
    expect(html).toContain('Text is too close to the trim edge');
    expect(html).toContain('CMYK total ink limit exceeded');
    expect(html).toContain('Dieline is missing');
    expect(html).toContain('PDF/X standard not detected');
    expect(html).toContain('Cut contour is missing');
    expect(html).toContain('Technical details');
    expect(html).not.toContain('Недостаточный вылет');
    expect(html).not.toContain('Превышена сумма красок');
  });

  it('keeps public shared reports read-only unless an edit endpoint is provided', () => {
    const report = buildReport(
      baseAnalysis(),
      { id: 'p', name: 'Profile' },
      [{ code: 'RGB_OBJECTS_FOUND', severity: 'error', title: 'RGB found', message: 'RGB found.' }],
      'file.pdf'
    );

    const publicHtml = renderHtmlReport(report, { locale: 'en', shareUrl: 'https://pre-press.pro/r/token' });
    const editableHtml = renderHtmlReport(report, {
      locale: 'en',
      shareUrl: 'https://pre-press.pro/r/token',
      issueStatusEndpoint: '/r/token/issues/status'
    });

    expect(publicHtml).not.toContain('data-issue-status-control data-issue-key');
    expect(publicHtml).not.toContain('/r/token/issues/status');
    expect(editableHtml).toContain('data-issue-status-control data-issue-key');
    expect(editableHtml).toContain('data-issue-status-button');
    expect(editableHtml).toContain('/r/token/issues/status');
  });
});
