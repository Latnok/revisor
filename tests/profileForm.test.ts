import { describe, expect, it } from 'vitest';
import { buildProfileFromForm } from '../src/profiles/profileForm.js';

describe('buildProfileFromForm', () => {
  it('builds guided custom profile config', () => {
    const { slug, config } = buildProfileFromForm({
      name: 'Print House',
      description: 'Main profile',
      bleedMm: '3',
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
    expect(config.colors?.forbidRgb).toBe(true);
    expect(config.colors?.maxTotalInkPercent).toBe(280);
    expect(config.cutContour?.spotNames).toEqual(['CutContour', 'KissCut']);
    expect(config.dieline?.spotNames).toEqual(['Dieline', 'DieCut']);
  });
});
