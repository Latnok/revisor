import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkTotalInkCoverage(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const maxTotalInkPercent = profile.colors?.maxTotalInkPercent;
  if (!maxTotalInkPercent) return [];

  const exceeding = (analysis.cmykInkSamples ?? [])
    .filter((sample) => sample.totalPercent > maxTotalInkPercent)
    .sort((a, b) => b.totalPercent - a.totalPercent);

  if (exceeding.length === 0) return [];

  const topSamples = exceeding.slice(0, 10);
  const maxFound = topSamples[0].totalPercent;

  return [
    {
      code: 'TOTAL_INK_LIMIT_EXCEEDED',
      severity: 'error',
      title: 'Превышена сумма красок CMYK',
      message: `В PDF найдены CMYK-объекты с суммой красок до ${maxFound}%, лимит профиля: ${maxTotalInkPercent}%. Для флексо это может дать плохую сушку, грязь, отмарывание или нестабильный цвет.`,
      expected: { maxTotalInkPercent },
      actual: {
        maxFound,
        samples: topSamples.map((sample) => ({
          objectId: sample.objectId,
          operator: sample.operator,
          c: sample.c,
          m: sample.m,
          y: sample.y,
          k: sample.k,
          totalPercent: sample.totalPercent,
          context: sample.context
        }))
      },
      fixHint: 'Уменьшите TAC/Total Ink Coverage в цветоделении или через CMYK-профиль экспорта PDF. Для флексо согласуйте лимит с типографией под материал, краски и сушку.'
    }
  ];
}
