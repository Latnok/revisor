import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';
import { readPdfTextWords } from '../tools/pdftotext.js';

export async function checkSafeMargin(filePath: string, analysis: PdfAnalysis, profile: ProfileConfig): Promise<Issue[]> {
  const requiredMm = profile.safeMargin?.requiredMm;
  if (!requiredMm) return [];

  const words = await readPdfTextWords(filePath);
  const violations = words
    .map((word) => {
      const leftMm = word.xMinMm;
      const rightMm = word.pageWidthMm - word.xMaxMm;
      const topMm = word.yMinMm;
      const bottomMm = word.pageHeightMm - word.yMaxMm;
      const minDistanceMm = Math.min(leftMm, rightMm, topMm, bottomMm);
      return { ...word, leftMm, rightMm, topMm, bottomMm, minDistanceMm };
    })
    .filter((word) => word.minDistanceMm < requiredMm)
    .sort((a, b) => a.minDistanceMm - b.minDistanceMm);

  if (violations.length === 0) return [];

  const byPage = new Map<number, typeof violations>();
  for (const violation of violations) {
    byPage.set(violation.page, [...(byPage.get(violation.page) ?? []), violation]);
  }

  return [...byPage.entries()].map(([page, pageViolations]) => ({
    code: 'SAFE_MARGIN_TEXT_TOO_CLOSE',
    severity: 'error',
    title: 'Текст слишком близко к краю реза',
    message: `На странице ${page} найден текст ближе ${requiredMm} мм к краю. При порезке такой элемент может быть подрезан или выглядеть бракованным.`,
    page,
    expected: { safeMarginMm: requiredMm },
    actual: {
      samples: pageViolations.slice(0, 10).map((word) => ({
        text: word.text,
        minDistanceMm: Math.round(word.minDistanceMm * 100) / 100,
        leftMm: Math.round(word.leftMm * 100) / 100,
        rightMm: Math.round(word.rightMm * 100) / 100,
        topMm: Math.round(word.topMm * 100) / 100,
        bottomMm: Math.round(word.bottomMm * 100) / 100
      }))
    },
    fixHint: `Сдвиньте важный текст и контакты внутрь макета минимум на ${requiredMm} мм от линии реза. Фон и декоративные элементы могут доходить до края, если это задумано.`
  }));
}
