export type Severity = 'error' | 'warning' | 'info' | 'ok';

export type Issue = {
  code: string;
  severity: Severity;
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
  hasRgb: boolean;
  hasCmyk: boolean;
  hasDeviceN: boolean;
  hasSeparation: boolean;
};

export type ProfileConfig = {
  id: string;
  name: string;
  description?: string;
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
  colors?: {
    forbidRgb?: boolean;
    maxSpotColors?: number | null;
    allowedColorSpaces?: string[];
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
