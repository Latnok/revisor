import { z } from 'zod';
import type { ProfileConfig } from '../preflight/types.js';
import type { Locale } from '../i18n.js';

const optionalNumber = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : value),
  z.coerce.number().optional()
);

const optionalInt = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : value),
  z.coerce.number().int().optional()
);

const optionalText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().optional()
);

const formSchema = z.object({
  name: z.string().min(2),
  description: optionalText,
  pageWidthMm: optionalNumber.pipe(z.number().min(1).optional()),
  pageHeightMm: optionalNumber.pipe(z.number().min(1).optional()),
  pageToleranceMm: optionalNumber.pipe(z.number().min(0).optional()),
  bleedMm: optionalNumber.pipe(z.number().min(0).optional()),
  safeMarginMm: optionalNumber.pipe(z.number().min(0).optional()),
  forbidRgb: z.union([z.literal('on'), z.literal('true')]).optional(),
  minDpi: optionalInt.pipe(z.number().int().min(1).optional()),
  mustEmbedFonts: z.union([z.literal('on'), z.literal('true')]).optional(),
  enableCutContour: z.union([z.literal('on'), z.literal('true')]).optional(),
  cutContourSpotNames: z.string().optional(),
  enableDieline: z.union([z.literal('on'), z.literal('true')]).optional(),
  dielineSpotNames: z.string().optional(),
  maxSpotColors: optionalInt.pipe(z.number().int().min(1).optional()),
  maxTotalInkPercent: optionalInt.pipe(z.number().int().min(1).max(400).optional())
});

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `profile-${Date.now()}`;
}

function parseNames(value?: string): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildProfileFromForm(input: Record<string, unknown>, locale: Locale = 'ru'): { slug: string; config: ProfileConfig } {
  const form = formSchema.parse(input);
  const slug = slugify(form.name);
  const cutContourNames = parseNames(form.cutContourSpotNames);
  const dielineNames = parseNames(form.dielineSpotNames);

  const config: ProfileConfig = {
    id: slug,
    name: form.name,
    description: form.description,
    locales: {
      [locale]: {
        name: form.name,
        description: form.description
      }
    },
    type: 'custom_print_profile',
    page:
      typeof form.pageWidthMm === 'number' && typeof form.pageHeightMm === 'number'
        ? {
            widthMm: form.pageWidthMm,
            heightMm: form.pageHeightMm,
            toleranceMm: typeof form.pageToleranceMm === 'number' ? form.pageToleranceMm : 1
          }
        : undefined,
    bleed: typeof form.bleedMm === 'number' ? { requiredMm: form.bleedMm } : undefined,
    safeMargin: typeof form.safeMarginMm === 'number' ? { requiredMm: form.safeMarginMm } : undefined,
    colors: {
      forbidRgb: Boolean(form.forbidRgb),
      maxSpotColors: form.maxSpotColors,
      maxTotalInkPercent: form.maxTotalInkPercent
    },
    fonts: { mustBeEmbedded: Boolean(form.mustEmbedFonts) },
    images: typeof form.minDpi === 'number' ? { minDpi: form.minDpi } : undefined,
    cutContour: form.enableCutContour
      ? { required: true, spotNames: cutContourNames.length ? cutContourNames : ['CutContour'] }
      : undefined,
    technicalLayers: form.enableDieline ? { required: ['Dieline'] } : undefined,
    dieline: form.enableDieline
      ? { spotNames: dielineNames.length ? dielineNames : ['Dieline', 'DieCut', 'Cut'] }
      : undefined
  };

  return { slug, config };
}
