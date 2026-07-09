import { describe, expect, it } from 'vitest';
import { buildProfileFromForm } from '../src/profiles/profileForm.js';

describe('buildProfileFromForm', () => {
  it('builds guided custom profile config', () => {
    const { slug, config } = buildProfileFromForm({
      name: 'Print House',
      description: 'Main profile',
      pageWidthMm: '90',
      pageHeightMm: '50',
      pageToleranceMm: '0.5',
      bleedMm: '3',
      safeMarginMm: '1',
      forbidRgb: 'on',
      minDpi: '250',
      mustEmbedFonts: 'on',
      enableCutContour: 'on',
      cutContourSpotNames: 'CutContour,KissCut',
      enableDieline: 'on',
      dielineSpotNames: 'Dieline,DieCut',
      maxSpotColors: '8',
      maxTotalInkPercent: '280'
    });

    expect(slug).toBe('print-house');
    expect(config.locales?.ru).toEqual({ name: 'Print House', description: 'Main profile' });
    expect(config.page).toEqual({ widthMm: 90, heightMm: 50, toleranceMm: 0.5 });
    expect(config.safeMargin).toEqual({ requiredMm: 1 });
    expect(config.colors?.forbidRgb).toBe(true);
    expect(config.colors?.maxTotalInkPercent).toBe(280);
    expect(config.cutContour?.spotNames).toEqual(['CutContour', 'KissCut']);
    expect(config.dieline?.spotNames).toEqual(['Dieline', 'DieCut']);
  });

  it('stores custom profile localization for the selected language', () => {
    const { config } = buildProfileFromForm({ name: 'English Profile', description: 'For operators' }, 'en');

    expect(config.locales?.en).toEqual({ name: 'English Profile', description: 'For operators' });
    expect(config.locales?.ru).toBeUndefined();
  });
});
