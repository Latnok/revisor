import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkColorSpaces(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const rgbImages = analysis.images
    .filter((image) => image.color?.toLowerCase() === 'rgb')
    .map((image) => ({
      imageIndex: image.index,
      page: image.page,
      widthPx: image.widthPx,
      heightPx: image.heightPx,
      xPpi: image.xPpi,
      yPpi: image.yPpi
    }));

  if (!profile.colors?.forbidRgb || (!analysis.hasRgb && rgbImages.length === 0)) return [];

  const rgbObjects = analysis.rgbObjects ?? [];
  const message =
    rgbObjects.length > 0
      ? `PDF содержит RGB-объекты. Найдено объектов: ${rgbObjects.length}.`
      : rgbImages.length > 0
        ? `PDF содержит RGB-изображения. Найдено изображений: ${rgbImages.length}.`
      : 'PDF содержит RGB-объекты, но конкретные PDF-объекты не удалось определить по структуре файла.';

  return [
    {
      code: 'RGB_OBJECTS_FOUND',
      severity: 'error',
      title: 'В макете есть RGB-объекты',
      message,
      actual: { colorSpaces: analysis.colorSpaces, rgbObjects, rgbImages },
      fixHint: 'Преобразуйте указанные RGB-объекты в CMYK перед отправкой в печать.'
    }
  ];
}
