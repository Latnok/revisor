import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

function closeTo(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

export function checkPageSize(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const pageConfig = profile.page;
  const expectedWidth = pageConfig?.widthMm;
  const expectedHeight = pageConfig?.heightMm;
  if (pageConfig?.allowAnySize || !expectedWidth || !expectedHeight) return [];

  const toleranceMm = pageConfig.toleranceMm ?? 1;
  const issues: Issue[] = [];

  for (const page of analysis.info.pages) {
    const sameOrientation =
      closeTo(page.widthMm, expectedWidth, toleranceMm) &&
      closeTo(page.heightMm, expectedHeight, toleranceMm);

    if (!sameOrientation) {
      issues.push({
        code: 'PAGE_SIZE_MISMATCH',
        severity: 'error',
        title: 'Неверный формат страницы',
        message: `Страница ${page.page}: размер ${page.widthMm.toFixed(1)} x ${page.heightMm.toFixed(1)} мм, ожидается ${expectedWidth} x ${expectedHeight} мм.`,
        page: page.page,
        expected: { widthMm: expectedWidth, heightMm: expectedHeight, toleranceMm },
        actual: { widthMm: page.widthMm, heightMm: page.heightMm },
        fixHint: 'Проверьте размер документа и экспортируйте PDF в формате, который выбран в профиле проверки.'
      });
    }
  }

  return issues;
}
