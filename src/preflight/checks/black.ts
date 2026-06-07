import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkBlackUsage(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  if (!profile.black?.warnRichBlack) return [];

  const samples = analysis.richBlackSamples ?? [];
  if (samples.length === 0) return [];

  const textSamples = samples.filter((sample) => sample.isText);
  const targetSamples = profile.black.requireK100 && textSamples.length > 0 ? textSamples : samples;

  return [
    {
      code: textSamples.length > 0 ? 'RICH_BLACK_TEXT_FOUND' : 'RICH_BLACK_FOUND',
      severity: profile.black.requireK100 && textSamples.length > 0 ? 'error' : 'warning',
      title: textSamples.length > 0 ? 'Rich black text found' : 'Rich black CMYK mix found',
      message:
        textSamples.length > 0
          ? `Found ${textSamples.length} text black sample(s) using CMY components with K. Black text should be K100 only.`
          : `Found ${samples.length} black sample(s) using CMY components with K. Small text should usually be K100 only.`,
      expected: profile.black.requireK100 ? { blackText: 'K100' } : undefined,
      actual: { samples: targetSamples.slice(0, 10) },
      fixHint: 'Use K100 for small black text and fine strokes. Reserve rich black only for large solid areas when the print provider specifies the mix.'
    }
  ];
}
