import type { ProfileConfig } from '../preflight/types.js';

export const builtinProfiles: ProfileConfig[] = [
  {
    id: 'digital-print',
    name: 'Digital / Offset Print',
    type: 'commercial_print',
    page: { widthMm: null, heightMm: null, toleranceMm: 1, allowAnySize: true },
    bleed: { requiredMm: 3 },
    colors: { forbidRgb: true, allowedColorSpaces: ['DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] },
    fonts: { mustBeEmbedded: true },
    images: { minDpi: 250, recommendedDpi: 300 }
  },
  {
    id: 'oracal-contour-cut',
    name: 'Oracal / Contour Cut',
    type: 'vinyl_cut',
    bleed: { requiredMm: 2 },
    colors: { forbidRgb: true },
    cutContour: {
      required: true,
      spotNames: ['CutContour', 'KissCut', 'ThruCut'],
      mustBeVector: true,
      mustOverprint: true
    },
    whiteInk: { spotNames: ['White', 'White_Ink', 'OpaqueWhite', 'Белила'] }
  },
  {
    id: 'flexo-label',
    name: 'Flexo Label',
    type: 'flexo',
    bleed: { requiredMm: 2 },
    colors: { forbidRgb: true, maxSpotColors: 8, allowedColorSpaces: ['DeviceCMYK', 'Separation', 'DeviceN'] },
    technicalLayers: { required: ['Dieline'], optional: ['White', 'Varnish', 'Foil'] },
    dieline: { spotNames: ['Dieline', 'DieCut', 'Cut'], mustOverprint: true },
    whiteInk: { spotNames: ['White', 'OpaqueWhite', 'Белила'], mustBeSpot: true },
    images: { minDpi: 250 },
    fonts: { mustBeEmbedded: true }
  }
];
