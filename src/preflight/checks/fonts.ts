import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkFonts(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  if (!profile.fonts?.mustBeEmbedded) return [];

  return analysis.fonts
    .filter((font) => !font.embedded)
    .map((font) => ({
      code: 'FONT_NOT_EMBEDDED',
      severity: 'error',
      title: 'Шрифт не встроен',
      message: `Шрифт ${font.name} не встроен в PDF.`,
      actual: font,
      fixHint: 'Экспортируйте PDF со встроенными шрифтами или конвертируйте текст в кривые.'
    }));
}
