import type { Issue, PdfAnalysis, ProfileConfig } from './types.js';
import { checkBleedBox } from './checks/bleedBox.js';
import { checkColorSpaces } from './checks/colorSpaces.js';
import { checkCutContour } from './checks/cutContour.js';
import { checkFonts } from './checks/fonts.js';
import { checkImages } from './checks/images.js';
import { checkSpotColors } from './checks/spotColors.js';

export function runChecks(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  return [
    ...checkFonts(analysis, profile),
    ...checkImages(analysis, profile),
    ...checkColorSpaces(analysis, profile),
    ...checkCutContour(analysis, profile),
    ...checkSpotColors(analysis, profile),
    ...checkBleedBox(analysis, profile)
  ];
}
