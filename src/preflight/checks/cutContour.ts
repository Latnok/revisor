import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkCutContour(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  if (!profile.cutContour?.required) return [];

  const allowed = profile.cutContour.spotNames ?? [];
  const visibleSpots = analysis.spotColors.filter((spot) => !['All', 'None'].includes(spot));
  const foundNames = visibleSpots.filter((spot) => allowed.includes(spot));
  const usages = analysis.spotUsages.filter((usage) => allowed.includes(usage.name));
  const issues: Issue[] = [];

  if (foundNames.length === 0) {
    issues.push({
      code: 'CUT_CONTOUR_MISSING',
      severity: 'error',
      title: 'Cut contour is missing',
      message: `PDF must contain a cut contour spot color: ${allowed.join(', ')}.`,
      expected: allowed,
      actual: visibleSpots,
      fixHint: 'Add a vector cut contour with the spot color name required by the print provider.'
    });
    return issues;
  }

  if (profile.cutContour.mustBeVector && usages.length > 0 && usages.every((usage) => !usage.hasVectorOps || usage.hasImageOps)) {
    issues.push({
      code: 'CUT_CONTOUR_NOT_VECTOR',
      severity: 'error',
      title: 'Cut contour is not detected as vector path',
      message: `Found cut spot color ${foundNames.join(', ')}, but no vector path operators were detected for it.`,
      expected: { vectorPath: true, spotNames: allowed },
      actual: usages,
      fixHint: 'Create CutContour as a vector stroke/path, not as a raster image or flattened artwork.'
    });
  }

  if (profile.cutContour.mustOverprint && usages.length > 0 && usages.every((usage) => !usage.hasOverprint)) {
    issues.push({
      code: 'CUT_CONTOUR_OVERPRINT_MISSING',
      severity: 'warning',
      title: 'Cut contour overprint is not detected',
      message: `Found cut spot color ${foundNames.join(', ')}, but overprint was not detected on the sampled cut objects.`,
      expected: { overprint: true, spotNames: allowed },
      actual: usages,
      fixHint: 'Set the cut contour stroke to overprint if the print provider requires it.'
    });
  }

  if (profile.cutContour.mustBeClosed && usages.length > 0 && usages.every((usage) => !usage.hasClosePath)) {
    issues.push({
      code: 'CUT_CONTOUR_NOT_CLOSED',
      severity: 'warning',
      title: 'Cut contour closed path is not detected',
      message: `Found cut spot color ${foundNames.join(', ')}, but close-path operators were not detected.`,
      expected: { closedPath: true, spotNames: allowed },
      actual: usages,
      fixHint: 'Close the cut path and avoid open contours before exporting PDF.'
    });
  }

  return issues;
}
