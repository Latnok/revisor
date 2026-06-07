import type { Issue, PdfAnalysis, ProfileConfig } from './types.js';
import { checkBlackUsage } from './checks/black.js';
import { checkBleedBox } from './checks/bleedBox.js';
import { checkBleedContent } from './checks/bleedContent.js';
import { checkColorSpaces } from './checks/colorSpaces.js';
import { checkCutContour } from './checks/cutContour.js';
import { checkEffects } from './checks/effects.js';
import { checkFonts } from './checks/fonts.js';
import { checkImages } from './checks/images.js';
import { checkLineWidth } from './checks/lineWidth.js';
import { checkMultipage } from './checks/multipage.js';
import { checkPageSize } from './checks/pageSize.js';
import { checkPdfStandard } from './checks/pdfStandard.js';
import { checkSafeGeometry } from './checks/safeGeometry.js';
import { checkSpecialFinishes } from './checks/specialFinishes.js';
import { checkSpotColors } from './checks/spotColors.js';
import { checkTotalInkCoverage } from './checks/totalInk.js';

export function runChecks(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  return [
    ...checkFonts(analysis, profile),
    ...checkPdfStandard(analysis, profile),
    ...checkImages(analysis, profile),
    ...checkColorSpaces(analysis, profile),
    ...checkTotalInkCoverage(analysis, profile),
    ...checkBlackUsage(analysis, profile),
    ...checkCutContour(analysis, profile),
    ...checkSpecialFinishes(analysis, profile),
    ...checkSpotColors(analysis, profile),
    ...checkMultipage(analysis, profile),
    ...checkPageSize(analysis, profile),
    ...checkBleedBox(analysis, profile),
    ...checkBleedContent(analysis, profile),
    ...checkSafeGeometry(analysis, profile),
    ...checkLineWidth(analysis, profile),
    ...checkEffects(analysis, profile)
  ];
}
