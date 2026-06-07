import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkMultipage(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const config = profile.pages;
  if (!config) return [];

  const issues: Issue[] = [];
  const pageCount = analysis.info.pageCount;
  const allowedMultiples = config.allowedMultiples ?? (config.pageMultiple ? [config.pageMultiple] : []);

  if (allowedMultiples.length > 0 && !allowedMultiples.some((multiple) => pageCount % multiple === 0)) {
    issues.push({
      code: 'PAGE_COUNT_MULTIPLE_MISMATCH',
      severity: 'error',
      title: 'Page count does not match binding multiple',
      message: `PDF has ${pageCount} pages, but the profile requires a page count divisible by ${allowedMultiples.join(' or ')}.`,
      expected: { allowedMultiples },
      actual: { pageCount },
      fixHint: 'Add or remove pages so the file matches the printing and binding imposition requirement.'
    });
  }

  if (config.requireSinglePages || config.forbidSpreads) {
    const maxRatio = config.maxSpreadAspectRatio ?? 1.75;
    const spreadPages = analysis.info.pages.filter((page) => {
      const longSide = Math.max(page.widthMm, page.heightMm);
      const shortSide = Math.min(page.widthMm, page.heightMm);
      return shortSide > 0 && longSide / shortSide > maxRatio;
    });

    for (const page of spreadPages) {
      issues.push({
        code: 'SPREAD_PAGE_DETECTED',
        severity: 'error',
        title: 'Possible spread instead of single page',
        message: `Page ${page.page} has size ${page.widthMm.toFixed(1)} x ${page.heightMm.toFixed(1)} mm and looks like a spread. This profile expects page-by-page PDF.`,
        page: page.page,
        expected: { requireSinglePages: true, maxSpreadAspectRatio: maxRatio },
        actual: { widthMm: page.widthMm, heightMm: page.heightMm },
        fixHint: 'Export the document as individual pages, not printer spreads.'
      });
    }
  }

  return issues;
}
