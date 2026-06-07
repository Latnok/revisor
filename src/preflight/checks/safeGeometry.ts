import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

type Bounds = {
  objectId: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  context: string;
  kind: 'vector' | 'image';
};

function allBounds(analysis: PdfAnalysis): Bounds[] {
  return [
    ...analysis.vectorBounds.map((item) => ({ ...item, kind: 'vector' as const })),
    ...analysis.placedImages.map((item) => ({ ...item, kind: 'image' as const }))
  ];
}

export function checkSafeGeometry(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const requiredMm = profile.safeMargin?.requiredMm;
  if (!requiredMm) return [];

  const issues: Issue[] = [];
  const bounds = allBounds(analysis);
  if (bounds.length === 0) return [];

  for (const page of analysis.info.pages) {
    const tooClose = bounds
      .map((item) => {
        const left = item.xMm;
        const right = page.widthMm - (item.xMm + item.widthMm);
        const bottom = item.yMm;
        const top = page.heightMm - (item.yMm + item.heightMm);
        const minDistanceMm = Math.min(left, right, bottom, top);
        return { ...item, minDistanceMm, left, right, bottom, top };
      })
      .filter((item) => item.minDistanceMm >= 0 && item.minDistanceMm < requiredMm)
      .slice(0, 10);

    if (tooClose.length === 0) continue;

    issues.push({
      code: 'SAFE_MARGIN_OBJECT_TOO_CLOSE',
      severity: 'warning',
      title: 'Object is too close to trim edge',
      message: `Page ${page.page}: found vector/image objects closer than ${requiredMm} mm to the trim edge.`,
      page: page.page,
      expected: { safeMarginMm: requiredMm },
      actual: { samples: tooClose },
      fixHint: 'Move important vectors, logos and raster objects inside the safe zone. Backgrounds may intentionally extend to the edge.'
    });
  }

  return issues;
}
