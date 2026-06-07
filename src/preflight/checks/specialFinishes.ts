import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

function normalized(value: string): string {
  return value.toLowerCase().replace(/[\s_-]+/g, '');
}

function hasNamedSpot(spotColors: string[], expected: string): boolean {
  const target = normalized(expected);
  return spotColors.some((spot) => normalized(spot) === target);
}

export function checkSpecialFinishes(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const required = profile.specialFinishes?.required ?? [];
  const optional = profile.specialFinishes?.optional ?? [];
  if (required.length === 0 && optional.length === 0 && !profile.whiteInk) return [];

  const spotColors = analysis.spotColors.filter((spot) => !['All', 'None'].includes(spot));
  const issues: Issue[] = [];

  for (const name of required) {
    if (!hasNamedSpot(spotColors, name)) {
      issues.push({
        code: 'SPECIAL_FINISH_MISSING',
        severity: 'error',
        title: 'Required special finish spot color is missing',
        message: `The profile requires a separate spot color/layer named ${name}.`,
        expected: name,
        actual: spotColors,
        fixHint: 'Create the technical object as a separate spot color or layer with the exact name required by the print provider.'
      });
    }
  }

  if (profile.whiteInk?.mustBeSpot) {
    const names = profile.whiteInk.spotNames ?? ['White'];
    const found = names.some((name) => hasNamedSpot(spotColors, name));
    if (!found) {
      issues.push({
        code: 'WHITE_INK_SPOT_MISSING',
        severity: required.includes('White') ? 'error' : 'warning',
        title: 'White ink spot color is missing',
        message: `White ink must be a separate spot color. Expected one of: ${names.join(', ')}.`,
        expected: names,
        actual: spotColors,
        fixHint: 'Add white ink as a separate spot color plate, not as CMYK white.'
      });
    }
  }

  const foundSpecials = [...required, ...optional].filter((name) => hasNamedSpot(spotColors, name));
  if (foundSpecials.length > 0) {
    issues.push({
      code: 'SPECIAL_FINISHES_FOUND',
      severity: 'info',
      title: 'Special finish spot colors found',
      message: `Found technical spot colors/layers: ${foundSpecials.join(', ')}.`,
      actual: foundSpecials
    });
  }

  return issues;
}
