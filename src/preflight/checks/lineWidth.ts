import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkLineWidth(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const minWidthMm = profile.lines?.minWidthMm;
  const flagHairlines = profile.lines?.flagHairlines ?? true;
  if (!minWidthMm && !flagHairlines) return [];

  const tooThin = analysis.lineWidthSamples.filter((sample) => {
    if (flagHairlines && sample.widthPt === 0) return true;
    return typeof minWidthMm === 'number' && sample.widthMm < minWidthMm;
  });

  if (tooThin.length === 0) return [];

  return [
    {
      code: 'HAIRLINE_OR_THIN_LINE_FOUND',
      severity: 'warning',
      title: 'Hairline or too thin vector stroke found',
      message: `Found ${tooThin.length} vector stroke width sample(s) below the profile minimum.`,
      expected: { minWidthMm, flagHairlines },
      actual: {
        samples: tooThin.slice(0, 10).map((sample) => ({
          objectId: sample.objectId,
          widthPt: sample.widthPt,
          widthMm: Math.round(sample.widthMm * 1000) / 1000,
          context: sample.context
        }))
      },
      fixHint: 'Increase technical and printed line widths to the minimum accepted by the selected print profile.'
    }
  ];
}
