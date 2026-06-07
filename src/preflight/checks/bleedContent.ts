import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

function crossesTrim(bounds: { xMm: number; yMm: number; widthMm: number; heightMm: number }, trim: { x0: number; y0: number; x1: number; y1: number }): boolean {
  const x1 = bounds.xMm + bounds.widthMm;
  const y1 = bounds.yMm + bounds.heightMm;
  return bounds.xMm < trim.x0 || bounds.yMm < trim.y0 || x1 > trim.x1 || y1 > trim.y1;
}

export function checkBleedContent(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const requiredMm = profile.bleed?.requiredMm;
  if (!requiredMm) return [];

  const bounds = [...analysis.vectorBounds, ...analysis.placedImages];
  if (bounds.length === 0) return [];

  const issues: Issue[] = [];
  for (const page of analysis.info.pages) {
    if (!page.trimBox || !page.bleedBox) continue;
    const hasBleedContent = bounds.some((item) => crossesTrim(item, page.trimBox!));
    if (hasBleedContent) continue;

    issues.push({
      code: 'BLEED_CONTENT_NOT_DETECTED',
      severity: 'warning',
      title: 'No content detected in bleed area',
      message: `Page ${page.page}: TrimBox/BleedBox are present, but parsed vector/image bounds do not extend past TrimBox.`,
      page: page.page,
      expected: { contentExtendsPastTrim: true, requiredBleedMm: requiredMm },
      actual: { trimBox: page.trimBox, bleedBox: page.bleedBox, sampledObjects: bounds.length },
      fixHint: 'Extend backgrounds and edge-to-edge graphics past the trim line into bleed.'
    });
  }

  return issues;
}
