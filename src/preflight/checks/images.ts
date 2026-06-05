import type { Issue, PdfAnalysis, ProfileConfig } from '../types.js';

export function checkImages(analysis: PdfAnalysis, profile: ProfileConfig): Issue[] {
  const minDpi = profile.images?.minDpi;
  if (!minDpi) return [];

  return analysis.images
    .filter((image) => (image.xPpi ?? minDpi) < minDpi || (image.yPpi ?? minDpi) < minDpi)
    .map((image) => ({
      code: 'LOW_IMAGE_DPI',
      severity: 'warning',
      title: `Низкое разрешение изображения #${image.index}`,
      message: `Страница ${image.page}, изображение #${image.index}${image.objectId ? `, объект ${image.objectId}` : ''}: фактическое разрешение ${image.xPpi ?? 'неизвестно'} x ${image.yPpi ?? 'неизвестно'} DPI при требовании не ниже ${minDpi} DPI.`,
      page: image.page,
      expected: { minDpi, rule: 'xPpi >= minDpi и yPpi >= minDpi' },
      actual: {
        imageIndex: image.index,
        page: image.page,
        objectId: image.objectId,
        xPpi: image.xPpi,
        yPpi: image.yPpi,
        widthPx: image.widthPx,
        heightPx: image.heightPx,
        color: image.color,
        bitsPerComponent: image.bitsPerComponent,
        encoding: image.encoding
      },
      fixHint: 'Замените указанное изображение на версию с большим разрешением или уменьшите его физический размер в макете.'
    }));
}
