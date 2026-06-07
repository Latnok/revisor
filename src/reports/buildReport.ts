import type { Issue, PdfAnalysis, PreflightReport, ProfileConfig } from '../preflight/types.js';

export function buildReport(
  analysis: PdfAnalysis,
  profile: ProfileConfig,
  issues: Issue[],
  fileName?: string
): PreflightReport {
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const infos = issues.filter((issue) => issue.severity === 'info').length;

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
    issues
  };
}
