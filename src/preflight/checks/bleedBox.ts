import type { Box, Issue, PdfAnalysis, ProfileConfig } from '../types.js';

function bleedMargins(bleed: Box, trim: Box) {
  return {
    left: trim.x0 - bleed.x0,
    right: bleed.x1 - trim.x1,
    bottom: trim.y0 - bleed.y0,
    top: bleed.y1 - trim.y1
  };
}

export function checkBleedBox(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const requiredMm = profile.bleed?.requiredMm;
  if (!requiredMm) return [];

  const issues: Issue[] = [];
  for (const page of analysis.info.pages) {
    if (!page.trimBox || !page.bleedBox) {
      issues.push({
        code: 'BLEED_BOX_MISSING',
        severity: 'warning',
        title: 'Не найден TrimBox или BleedBox',
        message: `На странице ${page.page} не хватает TrimBox/BleedBox для точной проверки вылета.`,
        page: page.page,
        expected: { requiredMm }
      });
      continue;
    }

    const margins = bleedMargins(page.bleedBox, page.trimBox);
    const tooSmall = Object.values(margins).some((value) => value < requiredMm);
    if (tooSmall) {
      issues.push({
        code: 'BLEED_TOO_SMALL',
        severity: 'error',
        title: 'Недостаточный вылет',
        message: `На странице ${page.page} вылет меньше ${requiredMm} мм.`,
        page: page.page,
        expected: { requiredMm },
        actual: margins,
        fixHint: 'Увеличьте bleed и экспортируйте PDF с корректными TrimBox/BleedBox.'
      });
    }
  }

  return issues;
}
