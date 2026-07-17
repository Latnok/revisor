import type { Issue, PdfAnalysis, PreflightReport, ProfileConfig } from '../preflight/types.js';

function confidenceForIssue(issue: Issue): NonNullable<Issue['confidence']> {
  if (issue.confidence) return issue.confidence;
  if (
    [
      'FONT_NOT_EMBEDDED',
      'LOW_IMAGE_DPI',
      'PDFX_STANDARD_MISSING',
      'PDFX_STANDARD_NOT_ALLOWED',
      'OUTPUT_INTENT_MISSING',
      'PAGE_SIZE_MISMATCH',
      'TOO_MANY_SPOT_COLORS'
    ].includes(issue.code)
  ) {
    return 'high';
  }
  if (
    [
      'BLEED_CONTENT_NOT_DETECTED',
      'SAFE_MARGIN_TEXT_TOO_CLOSE',
      'SAFE_MARGIN_OBJECT_TOO_CLOSE',
      'TOTAL_INK_LIMIT_EXCEEDED',
      'CUT_CONTOUR_NOT_CLOSED',
      'CUT_CONTOUR_OVERPRINT_MISSING'
    ].includes(issue.code)
  ) {
    return 'low';
  }
  return 'medium';
}

export function buildReport(
  analysis: PdfAnalysis,
  profile: ProfileConfig,
  issues: Issue[],
  fileName?: string
): PreflightReport {
  const issuesWithConfidence = issues.map((issue) => ({ ...issue, confidence: confidenceForIssue(issue) }));
  const errors = issuesWithConfidence.filter((issue) => issue.severity === 'error').length;
  const warnings = issuesWithConfidence.filter((issue) => issue.severity === 'warning').length;
  const infos = issuesWithConfidence.filter((issue) => issue.severity === 'info').length;

  return {
    status: errors > 0 ? 'failed' : warnings > 0 ? 'passed_with_warnings' : 'passed',
    printStatus: errors > 0 ? 'Critical' : warnings > 0 ? 'Warning' : 'OK',
    profileId: profile.id,
    profileName: profile.name,
    generatedAt: new Date().toISOString(),
    fileName,
    summary: { errors, warnings, infos },
    document: {
      pageCount: analysis.info.pageCount,
      pageSizes: analysis.info.pages.map((page) => ({
        page: page.page,
        widthMm: page.widthMm,
        heightMm: page.heightMm
      })),
      colorSpaces: analysis.colorSpaces,
      spotColors: analysis.spotColors
    },
    issues: issuesWithConfidence
  };
}
