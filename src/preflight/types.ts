export type Severity = 'error' | 'warning' | 'info' | 'ok';
export type Confidence = 'high' | 'medium' | 'low';

export type Issue = {
  code: string;
  severity: Severity;
  confidence?: Confidence;
  title: string;
  message: string;
  page?: number;
  expected?: unknown;
  actual?: unknown;
  fixHint?: string;
};

export type Box = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export type PdfInfo = {
  pageCount: number;
  pdfVersion?: string;
  tagged?: boolean;
  metadata?: {
    title?: string;
    subject?: string;
    author?: string;
    creator?: string;
    producer?: string;
    creationDate?: string;
    modDate?: string;
  };
  pages: Array<{
    page: number;
    widthMm: number;
    heightMm: number;
    mediaBox?: Box;
    cropBox?: Box;
    trimBox?: Box;
    bleedBox?: Box;
  }>;
};

export type PdfFont = {
  name: string;
  type?: string;
  embedded: boolean;
  subset?: boolean;
};

export type PdfImage = {
  index: number;
  objectId?: string;
  page: number;
  widthPx: number;
  heightPx: number;
  xPpi?: number;
  yPpi?: number;
  color?: string;
  bitsPerComponent?: number;
  encoding?: string;
};

export type PdfAnalysis = {
  info: PdfInfo;
  fonts: PdfFont[];
  images: PdfImage[];
  colorSpaces: string[];
  spotColors: string[];
  rgbObjects: Array<{
    objectId: string;
    context: string;
  }>;
  cmykInkSamples: Array<{
    objectId: string;
    operator: 'k' | 'K';
    c: number;
    m: number;
    y: number;
    k: number;
    totalPercent: number;
    isText: boolean;
    context: string;
  }>;
  pdfXStandards: string[];
  outputIntents: Array<{
    objectId: string;
    subtype?: string;
    outputConditionIdentifier?: string;
    info?: string;
    context: string;
  }>;
  vectorBounds: Array<{
    objectId: string;
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
    context: string;
  }>;
  placedImages: Array<{
    objectId: string;
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
    context: string;
  }>;
  spotUsages: Array<{
    objectId: string;
    name: string;
    hasVectorOps: boolean;
    hasPaintOps: boolean;
    hasClosePath: boolean;
    hasOverprint: boolean;
    hasImageOps: boolean;
    minLineWidthMm?: number;
    context: string;
  }>;
  hiddenObjects: Array<{
    objectId: string;
    reason: string;
    context: string;
  }>;
  whiteOverprintObjects: Array<{
    objectId: string;
    context: string;
  }>;
  transparencyObjects: Array<{
    objectId: string;
    context: string;
  }>;
  optionalContentGroups: Array<{
    objectId: string;
    name: string;
    hidden: boolean;
  }>;
  lineWidthSamples: Array<{
    objectId: string;
    widthPt: number;
    widthMm: number;
    context: string;
  }>;
  richBlackSamples: Array<{
    objectId: string;
    operator: 'k' | 'K';
    c: number;
    m: number;
    y: number;
    k: number;
    totalPercent: number;
    isText: boolean;
    context: string;
  }>;
  hasRgb: boolean;
  hasCmyk: boolean;
  hasDeviceN: boolean;
  hasSeparation: boolean;
  hasTransparency: boolean;
  hasOutputIntent: boolean;
};

export type ProfileConfig = {
  id: string;
  name: string;
  description?: string;
  locales?: Partial<Record<'ru' | 'en', { name?: string; description?: string }>>;
  type?: string;
  page?: {
    widthMm?: number | null;
    heightMm?: number | null;
    toleranceMm?: number;
    allowAnySize?: boolean;
  };
  bleed?: {
    requiredMm?: number;
  };
  safeMargin?: {
    requiredMm?: number;
  };
  colors?: {
    forbidRgb?: boolean;
    maxSpotColors?: number | null;
    maxTotalInkPercent?: number | null;
    allowedColorSpaces?: string[];
  };
  pdf?: {
    allowedStandards?: string[];
    requirePdfX?: boolean;
    requireOutputIntent?: boolean;
  };
  black?: {
    warnRichBlack?: boolean;
    requireK100?: boolean;
  };
  fonts?: {
    mustBeEmbedded?: boolean;
  };
  images?: {
    minDpi?: number;
    recommendedDpi?: number;
  };
  cutContour?: {
    required?: boolean;
    spotNames?: string[];
    mustBeVector?: boolean;
    mustOverprint?: boolean;
    mustBeClosed?: boolean;
  };
  pages?: {
    requireSinglePages?: boolean;
    forbidSpreads?: boolean;
    pageMultiple?: number;
    allowedMultiples?: number[];
    maxSpreadAspectRatio?: number;
  };
  lines?: {
    minWidthMm?: number;
    flagHairlines?: boolean;
  };
  effects?: {
    warnTransparency?: boolean;
    warnLayers?: boolean;
    forbidHiddenLayers?: boolean;
    warnHiddenObjects?: boolean;
    forbidWhiteOverprint?: boolean;
  };
  specialFinishes?: {
    required?: string[];
    optional?: string[];
  };
  technicalLayers?: {
    required?: string[];
    optional?: string[];
  };
  dieline?: {
    spotNames?: string[];
    mustOverprint?: boolean;
  };
  whiteInk?: {
    spotNames?: string[];
    mustBeSpot?: boolean;
  };
};

export type PreflightReport = {
  status: 'passed' | 'passed_with_warnings' | 'failed';
  printStatus: 'OK' | 'Warning' | 'Critical';
  profileId: string;
  profileName: string;
  generatedAt: string;
  fileName?: string;
  summary: {
    errors: number;
    warnings: number;
    infos: number;
  };
  document: {
    pageCount: number;
    pageSizes: Array<{
      page: number;
      widthMm: number;
      heightMm: number;
    }>;
    colorSpaces: string[];
    spotColors: string[];
  };
  issues: Issue[];
};
