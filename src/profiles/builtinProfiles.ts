import type { ProfileConfig } from '../preflight/types.js';

export const builtinProfiles: ProfileConfig[] = [
  {
    id: 'digital-print',
    name: 'Цифровая / офсетная печать',
    description: 'Базовый профиль для листовой CMYK-печати: PDF/X, вылет 3 мм, безопасный отступ 3 мм, 250 DPI.',
    locales: {
      ru: { name: 'Цифровая / офсетная печать', description: 'Базовый профиль для листовой CMYK-печати: PDF/X, вылет 3 мм, безопасный отступ 3 мм, 250 DPI.' },
      en: { name: 'Digital / offset print', description: 'Default sheet-fed CMYK print profile: PDF/X, 3 mm bleed, 3 mm safe margin, 250 DPI.' }
    },
    type: 'commercial_print',
    page: { widthMm: null, heightMm: null, toleranceMm: 1, allowAnySize: true },
    bleed: { requiredMm: 3 },
    safeMargin: { requiredMm: 3 },
    colors: { forbidRgb: true, maxTotalInkPercent: 300, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    pdf: { requirePdfX: true, allowedStandards: ['PDF/X-1a', 'PDF/X-4'], requireOutputIntent: true },
    black: { warnRichBlack: true, requireK100: true },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 250, recommendedDpi: 300 },
    lines: { minWidthMm: 0.2, flagHairlines: true },
    effects: { warnTransparency: true, warnLayers: true, forbidHiddenLayers: true, warnHiddenObjects: true, forbidWhiteOverprint: true }
  },
  {
    id: 'multipage-print',
    name: 'Многостраничная печать',
    description: 'Профиль для буклетов, каталогов и брошюр: постраничный PDF, вылет 3 мм, отступ 5 мм, кратность страниц.',
    locales: {
      ru: { name: 'Многостраничная печать', description: 'Профиль для буклетов, каталогов и брошюр: постраничный PDF, вылет 3 мм, отступ 5 мм, кратность страниц.' },
      en: { name: 'Multipage print', description: 'Profile for booklets, catalogs and brochures: page-by-page PDF, 3 mm bleed, 5 mm safe margin, page count rules.' }
    },
    type: 'multipage_print',
    bleed: { requiredMm: 3 },
    safeMargin: { requiredMm: 5 },
    pages: { requireSinglePages: true, forbidSpreads: true, allowedMultiples: [2, 4], maxSpreadAspectRatio: 1.75 },
    colors: { forbidRgb: true, maxTotalInkPercent: 300, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    pdf: { requirePdfX: true, allowedStandards: ['PDF/X-1a', 'PDF/X-4'], requireOutputIntent: true },
    black: { warnRichBlack: true, requireK100: true },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 250, recommendedDpi: 300 },
    lines: { minWidthMm: 0.2, flagHairlines: true },
    effects: { warnTransparency: true, warnLayers: true, forbidHiddenLayers: true, warnHiddenObjects: true, forbidWhiteOverprint: true }
  },
  {
    id: 'wide-format',
    name: 'Широкоформатная печать',
    description: 'Профиль для баннеров, постеров и вывесок: допускает ниже DPI, но требует больший безопасный отступ.',
    locales: {
      ru: { name: 'Широкоформатная печать', description: 'Профиль для баннеров, постеров и вывесок: допускает ниже DPI, но требует больший безопасный отступ.' },
      en: { name: 'Wide format print', description: 'Profile for banners, posters and signage: lower DPI is allowed, but the safe margin is larger.' }
    },
    type: 'wide_format',
    safeMargin: { requiredMm: 20 },
    colors: { forbidRgb: true, maxTotalInkPercent: 280, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    pdf: { requireOutputIntent: true },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 72, recommendedDpi: 150 },
    lines: { minWidthMm: 0.3, flagHairlines: true },
    effects: { warnTransparency: true, warnLayers: true, forbidHiddenLayers: true, warnHiddenObjects: true, forbidWhiteOverprint: true }
  },
  {
    id: 'packaging-special-finishing',
    name: 'Упаковка / стикеры / отделка',
    description: 'Профиль для упаковки, этикеток и спецотделки: CutContour, белила, лак, фольга и spot-проверки.',
    locales: {
      ru: { name: 'Упаковка / стикеры / отделка', description: 'Профиль для упаковки, этикеток и спецотделки: CutContour, белила, лак, фольга и spot-проверки.' },
      en: { name: 'Packaging / stickers / finishing', description: 'Profile for packaging, labels and finishing: CutContour, white ink, varnish, foil and spot checks.' }
    },
    type: 'packaging',
    bleed: { requiredMm: 3 },
    safeMargin: { requiredMm: 3 },
    colors: { forbidRgb: true, maxTotalInkPercent: 280, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    pdf: { requirePdfX: true, allowedStandards: ['PDF/X-1a', 'PDF/X-4'], requireOutputIntent: true },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 250, recommendedDpi: 300 },
    cutContour: { required: true, spotNames: ['CutContour', 'Cut', 'KissCut', 'ThruCut'], mustBeVector: true, mustOverprint: true, mustBeClosed: true },
    whiteInk: { spotNames: ['White', 'White_Ink', 'OpaqueWhite', 'Belila'], mustBeSpot: true },
    specialFinishes: { optional: ['White', 'UF', 'Foil', 'Varnish', 'Lacquer', 'Emboss'] },
    lines: { minWidthMm: 0.2, flagHairlines: true },
    effects: { warnTransparency: true, warnLayers: true, forbidHiddenLayers: true, warnHiddenObjects: true, forbidWhiteOverprint: true }
  },
  {
    id: 'oracal-contour-cut',
    name: 'Oracal / контурная резка',
    description: 'Профиль для наклеек и пленки с обязательным spot-контуром CutContour.',
    locales: {
      ru: { name: 'Oracal / контурная резка', description: 'Профиль для наклеек и пленки с обязательным spot-контуром CutContour.' },
      en: { name: 'Oracal / contour cut', description: 'Sticker and vinyl profile with a required CutContour spot color.' }
    },
    type: 'vinyl_cut',
    bleed: { requiredMm: 2 },
    colors: { forbidRgb: true, maxTotalInkPercent: 280 },
    pdf: { requirePdfX: true, allowedStandards: ['PDF/X-1a', 'PDF/X-4'], requireOutputIntent: true },
    cutContour: {
      required: true,
      spotNames: ['CutContour', 'KissCut', 'ThruCut'],
      mustBeVector: true,
      mustOverprint: true,
      mustBeClosed: true
    },
    whiteInk: { spotNames: ['White', 'White_Ink', 'OpaqueWhite', 'Belila'], mustBeSpot: true },
    specialFinishes: { optional: ['White', 'UF', 'Foil', 'Varnish', 'Lacquer'] },
    lines: { minWidthMm: 0.2, flagHairlines: true },
    effects: { warnTransparency: true, warnLayers: true, forbidHiddenLayers: true, warnHiddenObjects: true, forbidWhiteOverprint: true }
  },
  {
    id: 'flexo-label',
    name: 'Флексо этикетка',
    description: 'Флексо-профиль для этикеток: Dieline, spot colors, белила и ограничение суммы красок 280%.',
    locales: {
      ru: { name: 'Флексо этикетка', description: 'Флексо-профиль для этикеток: Dieline, spot colors, белила и ограничение суммы красок 280%.' },
      en: { name: 'Flexo label', description: 'Flexographic label profile: Dieline, spot colors, white ink and 280% total ink coverage.' }
    },
    type: 'flexo',
    bleed: { requiredMm: 2 },
    colors: { forbidRgb: true, maxSpotColors: 8, maxTotalInkPercent: 280, allowedColorSpaces: ['DeviceCMYK', 'Separation', 'DeviceN'] },
    pdf: { requirePdfX: true, allowedStandards: ['PDF/X-1a', 'PDF/X-4'], requireOutputIntent: true },
    black: { warnRichBlack: true, requireK100: true },
    technicalLayers: { required: ['Dieline'], optional: ['White', 'Varnish', 'Foil'] },
    specialFinishes: { optional: ['White', 'Varnish', 'Foil', 'UF', 'Lacquer'] },
    dieline: { spotNames: ['Dieline', 'DieCut', 'Cut'], mustOverprint: true },
    whiteInk: { spotNames: ['White', 'OpaqueWhite', 'Belila'], mustBeSpot: true },
    images: { minDpi: 250 },
    fonts: { mustBeEmbedded: true },
    lines: { minWidthMm: 0.2, flagHairlines: true },
    effects: { warnTransparency: true, warnLayers: true, forbidHiddenLayers: true, warnHiddenObjects: true, forbidWhiteOverprint: true }
  },
  {
    id: 'business-card-90x50',
    name: 'Визитка 90 x 50 мм',
    description: 'Профиль визитки с проверкой формата 90 x 50 мм и внутреннего отступа от края 1 мм.',
    locales: {
      ru: { name: 'Визитка 90 x 50 мм', description: 'Профиль визитки с проверкой формата 90 x 50 мм и внутреннего отступа от края 1 мм.' },
      en: { name: 'Business card 90 x 50 mm', description: 'Fixed-size business card profile with a 90 x 50 mm format check and 1 mm inner safe margin.' }
    },
    type: 'business_card',
    page: { widthMm: 90, heightMm: 50, toleranceMm: 1 },
    safeMargin: { requiredMm: 1 },
    colors: { forbidRgb: true, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 300, recommendedDpi: 300 }
  },
  {
    id: 'trifold-a4-landscape',
    name: 'Трифолд A4 альбомный',
    description: 'Профиль евро-буклета/трифолда на A4 альбомном формате 297 x 210 мм.',
    locales: {
      ru: { name: 'Трифолд A4 альбомный', description: 'Профиль евро-буклета/трифолда на A4 альбомном формате 297 x 210 мм.' },
      en: { name: 'A4 landscape trifold', description: 'A4 landscape trifold brochure profile, 297 x 210 mm.' }
    },
    type: 'trifold',
    page: { widthMm: 297, heightMm: 210, toleranceMm: 1 },
    bleed: { requiredMm: 3 },
    colors: { forbidRgb: true, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 250, recommendedDpi: 300 }
  },
  {
    id: 'flyer-a5',
    name: 'Флаер A5',
    description: 'Профиль флаера A5 портретного формата 148 x 210 мм с вылетом 3 мм.',
    locales: {
      ru: { name: 'Флаер A5', description: 'Профиль флаера A5 портретного формата 148 x 210 мм с вылетом 3 мм.' },
      en: { name: 'A5 flyer', description: 'A5 portrait flyer profile, 148 x 210 mm, with 3 mm bleed.' }
    },
    type: 'flyer',
    page: { widthMm: 148, heightMm: 210, toleranceMm: 1 },
    bleed: { requiredMm: 3 },
    colors: { forbidRgb: true, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 250, recommendedDpi: 300 }
  }
];
