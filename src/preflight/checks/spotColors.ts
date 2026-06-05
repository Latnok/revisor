import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkSpotColors(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const issues: Issue[] = [];
  const spotColors = analysis.spotColors.filter((spot) => !['All', 'None'].includes(spot));

  if (profile.technicalLayers?.required?.includes('Dieline')) {
    const allowed = profile.dieline?.spotNames ?? ['Dieline'];
    const found = spotColors.some((spot) => allowed.includes(spot));
    if (!found) {
      issues.push({
        code: 'DIELINE_MISSING',
        severity: 'error',
        title: 'Не найден штамп/контур высечки',
        message: `PDF должен содержать spot color для Dieline: ${allowed.join(', ')}.`,
        expected: allowed,
        actual: spotColors,
        fixHint: 'Добавьте технический контур высечки отдельным spot color.'
      });
    }
  }

  if (typeof profile.colors?.maxSpotColors === 'number' && spotColors.length > profile.colors.maxSpotColors) {
    issues.push({
      code: 'TOO_MANY_SPOT_COLORS',
      severity: 'warning',
      title: 'Слишком много spot colors',
      message: `Найдено ${spotColors.length} spot colors при лимите ${profile.colors.maxSpotColors}.`,
      expected: profile.colors.maxSpotColors,
      actual: spotColors
    });
  }

  if (spotColors.length > 0) {
    issues.push({
      code: 'SPOT_COLORS_FOUND',
      severity: 'info',
      title: 'Найдены spot colors',
      message: `Spot colors: ${spotColors.join(', ')}.`,
      actual: spotColors
    });
  }

  return issues;
}
