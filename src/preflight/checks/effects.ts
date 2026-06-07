import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkEffects(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const config = profile.effects;
  if (!config) return [];

  const issues: Issue[] = [];

  if (config.forbidWhiteOverprint !== false && analysis.whiteOverprintObjects.length > 0) {
    issues.push({
      code: 'WHITE_OVERPRINT_FOUND',
      severity: 'error',
      title: 'White object has overprint enabled',
      message: `Found ${analysis.whiteOverprintObjects.length} object(s) that combine white color with overprint. White overprint may disappear in print.`,
      actual: { samples: analysis.whiteOverprintObjects.slice(0, 10) },
      fixHint: 'Disable overprint for white objects or replace the object with a proper spot White plate when white ink is required.'
    });
  }

  if (config.warnTransparency && analysis.transparencyObjects.length > 0) {
    issues.push({
      code: 'TRANSPARENCY_FOUND',
      severity: 'warning',
      title: 'Transparency or blending detected',
      message: `Found ${analysis.transparencyObjects.length} object(s) with transparency, soft masks or non-normal blend modes.`,
      actual: { samples: analysis.transparencyObjects.slice(0, 10) },
      fixHint: 'For PDF/X-1a flatten transparency before export. For PDF/X-4 confirm that the print provider accepts live transparency.'
    });
  }

  const hiddenLayers = analysis.optionalContentGroups.filter((group) => group.hidden);
  if (config.forbidHiddenLayers && hiddenLayers.length > 0) {
    issues.push({
      code: 'HIDDEN_LAYERS_FOUND',
      severity: 'error',
      title: 'Hidden PDF layers found',
      message: `Found hidden optional content groups: ${hiddenLayers.map((layer) => layer.name).join(', ')}.`,
      actual: hiddenLayers,
      fixHint: 'Remove hidden or unused layers before sending the file to print.'
    });
  } else if (config.warnLayers && analysis.optionalContentGroups.length > 0) {
    issues.push({
      code: 'PDF_LAYERS_FOUND',
      severity: 'warning',
      title: 'PDF layers found',
      message: `Found PDF layers: ${analysis.optionalContentGroups.map((layer) => layer.name).join(', ')}.`,
      actual: analysis.optionalContentGroups,
      fixHint: 'Check that only required technical layers are present and visible.'
    });
  }

  if (config.warnHiddenObjects && analysis.hiddenObjects.length > 0) {
    issues.push({
      code: 'HIDDEN_OBJECTS_FOUND',
      severity: 'warning',
      title: 'Invisible or hidden PDF objects found',
      message: `Found ${analysis.hiddenObjects.length} object(s) that look invisible or hidden.`,
      actual: { samples: analysis.hiddenObjects.slice(0, 10) },
      fixHint: 'Remove invisible text, zero-alpha artwork and unused hidden objects before production export.'
    });
  }

  return issues;
}
