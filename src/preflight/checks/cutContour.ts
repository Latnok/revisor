import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkCutContour(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  if (!profile.cutContour?.required) return [];

  const allowed = profile.cutContour.spotNames ?? [];
  const found = analysis.spotColors.filter((spot) => !['All', 'None'].includes(spot)).some((spot) => allowed.includes(spot));
  if (found) return [];

  return [
    {
      code: 'CUT_CONTOUR_MISSING',
      severity: 'error',
      title: 'Не найден контур резки',
      message: `PDF должен содержать spot color контура резки: ${allowed.join(', ')}.`,
      expected: allowed,
      actual: analysis.spotColors.filter((spot) => !['All', 'None'].includes(spot)),
      fixHint: 'Добавьте в макет векторный контур резки с нужным именем spot color.'
    }
  ];
}
