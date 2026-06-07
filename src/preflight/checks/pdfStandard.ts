import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

function matchesAllowedStandard(actual: string, allowed: string): boolean {
  return actual.toLowerCase().replace(/[\s:-]+/g, '') === allowed.toLowerCase().replace(/[\s:-]+/g, '');
}

export function checkPdfStandard(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const pdf = profile.pdf;
  if (!pdf?.requirePdfX && !pdf?.requireOutputIntent && !pdf?.allowedStandards?.length) return [];

  const issues: Issue[] = [];
  const standards = analysis.pdfXStandards ?? [];
  const allowedStandards = pdf.allowedStandards ?? ['PDF/X-1a', 'PDF/X-4'];

  if (pdf.requirePdfX && standards.length === 0) {
    issues.push({
      code: 'PDFX_STANDARD_MISSING',
      severity: 'warning',
      title: 'PDF/X standard not detected',
      message: `The profile expects PDF/X (${allowedStandards.join(' or ')}), but no PDF/X marker was found in metadata/catalog.`,
      expected: { allowedStandards },
      actual: { pdfXStandards: standards, metadata: analysis.info.metadata },
      fixHint: 'Export the file as PDF/X-1a or PDF/X-4 according to the print provider requirements.'
    });
  }

  if (standards.length > 0 && pdf.allowedStandards?.length) {
    const accepted = standards.some((standard) => allowedStandards.some((allowed) => matchesAllowedStandard(standard, allowed)));
    if (!accepted) {
      issues.push({
        code: 'PDFX_STANDARD_NOT_ALLOWED',
        severity: 'warning',
        title: 'Unexpected PDF/X standard',
        message: `Detected PDF/X marker(s): ${standards.join(', ')}. The profile allows ${allowedStandards.join(' or ')}.`,
        expected: { allowedStandards },
        actual: { pdfXStandards: standards }
      });
    }
  }

  if (pdf.requireOutputIntent && !analysis.hasOutputIntent) {
    issues.push({
      code: 'OUTPUT_INTENT_MISSING',
      severity: 'warning',
      title: 'Output intent is missing',
      message: 'No PDF OutputIntent was found. Production PDFs should include the intended print condition/profile.',
      expected: { outputIntent: true },
      actual: { outputIntents: analysis.outputIntents },
      fixHint: 'Export the PDF with the print provider ICC/profile output intent.'
    });
  }

  return issues;
}
