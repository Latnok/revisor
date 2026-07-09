import type { Issue, PreflightReport } from '../preflight/types.js';
import type { Locale } from '../i18n.js';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

type DisplayIssue = {
  number: number;
  title: string;
  message: string;
  fixHint?: string;
  issue: Issue;
  issueKey: string;
  imageIndex?: number;
  thumbnailUrl?: string;
};

export type IssueWorkflowStatus = 'todo' | 'in_progress' | 'done' | 'needs_help';

export type HtmlReportOptions = {
  locale?: Locale;
  previewUrl?: string;
  shareUrl?: string;
  expiresAt?: Date | string | null;
  retentionDays?: number;
  issueStatuses?: Record<string, IssueWorkflowStatus>;
  issueStatusEndpoint?: string;
};

const ISSUE_STATUS_LABELS: Record<IssueWorkflowStatus, string> = {
  todo: 'надо сделать',
  in_progress: 'в процессе',
  done: 'сделано',
  needs_help: 'требуется помощь'
};

const EN_ISSUE_STATUS_LABELS: Record<IssueWorkflowStatus, string> = {
  todo: 'to do',
  in_progress: 'in progress',
  done: 'done',
  needs_help: 'needs help'
};

function issueStatusLabels(locale: Locale): Record<IssueWorkflowStatus, string> {
  return locale === 'en' ? EN_ISSUE_STATUS_LABELS : ISSUE_STATUS_LABELS;
}

function issueKey(issue: Issue, index: number): string {
  return `${index + 1}:${issue.code}`;
}

function renderIssueStatusControl(displayIssue: DisplayIssue, options: HtmlReportOptions): string {
  const endpoint = options.issueStatusEndpoint;
  if (!endpoint) return '';
  const current = options.issueStatuses?.[displayIssue.issueKey] ?? 'todo';
  const locale = options.locale ?? 'ru';
  const choices = Object.entries(issueStatusLabels(locale))
    .map(
      ([value, label]) => `<button type="button" class="issue-status-button ${value === current ? 'active' : ''}" data-issue-status-button data-status="${escapeHtml(value)}">${escapeHtml(label)}</button>`
    )
    .join('');

  return `<div class="issue-status-control" data-issue-status-control data-issue-key="${escapeHtml(displayIssue.issueKey)}" data-endpoint="${escapeHtml(endpoint)}" data-current-status="${escapeHtml(current)}">
    <span>${locale === 'en' ? 'Status' : 'Статус'}</span>
    <div class="issue-status-buttons">${choices}</div>
  </div>`;
}

function issueWorkflowClass(displayIssue: DisplayIssue, options: HtmlReportOptions): string {
  return `workflow-${options.issueStatuses?.[displayIssue.issueKey] ?? 'todo'}`;
}

function statusText(status: PreflightReport['status'], locale: Locale = 'ru'): string {
  const ru = { passed: 'Проверка пройдена', passed_with_warnings: 'Есть предупреждения', failed: 'Есть ошибки' };
  const en = { passed: 'Check passed', passed_with_warnings: 'Warnings found', failed: 'Errors found' };
  return (locale === 'en' ? en : ru)[status];
}

function printStatusText(report: PreflightReport): string {
  return report.printStatus ?? (report.status === 'failed' ? 'Critical' : report.status === 'passed_with_warnings' ? 'Warning' : 'OK');
}

function issueClass(severity: string): string {
  return severity === 'error' ? 'error' : severity === 'warning' ? 'warning' : 'info';
}

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function numberValue(value: unknown): number | undefined {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function formatValue(value: unknown, locale: Locale = 'ru'): string {
  if (value === undefined || value === null || value === '') return locale === 'en' ? 'not specified' : 'не указано';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

function jobBaseUrl(previewUrl?: string): string | undefined {
  return previewUrl?.replace(/\/preview$/, '');
}

function imageThumbUrl(baseUrl: string | undefined, imageIndex: number | undefined): string | undefined {
  return baseUrl && imageIndex ? `${baseUrl}/images/${imageIndex}` : undefined;
}

function pagePreviewUrl(baseUrl: string | undefined, page: number): string | undefined {
  return baseUrl ? `${baseUrl}/pages/${page}/preview` : undefined;
}

function issuePage(displayIssue: DisplayIssue): number | undefined {
  const actual = objectValue(displayIssue.issue.actual);
  return numberValue(displayIssue.issue.page ?? actual.page);
}

function missingValue(locale: Locale): string {
  return locale === 'en' ? 'unknown' : 'неизвестно';
}

function humanizeLowDpi(issue: Issue, imageIndex: number, locale: Locale): Pick<DisplayIssue, 'title' | 'message'> {
  const actual = objectValue(issue.actual);
  const expected = objectValue(issue.expected);
  const unknown = missingValue(locale);
  const page = issue.page ?? actual.page ?? unknown;
  const widthPx = actual.widthPx ?? unknown;
  const heightPx = actual.heightPx ?? unknown;
  const xPpi = actual.xPpi ?? unknown;
  const yPpi = actual.yPpi ?? unknown;
  const minDpi = expected.minDpi ?? (locale === 'en' ? 'the profile requirement' : 'заданного профилем');

  if (locale === 'en') {
    return {
      title: `Image #${imageIndex} on page ${page} is not sharp enough for print`,
      message: `This image has ${xPpi} x ${yPpi} DPI, but the profile requires at least ${minDpi} DPI. Source size: ${widthPx} x ${heightPx} px. Replace the image with a higher-resolution version or reduce its physical size in the layout.`
    };
  }

  return {
    title: `Картинка #${imageIndex} на странице ${page} выглядит недостаточно четкой для печати`,
    message: `У этой картинки ${xPpi} x ${yPpi} DPI, а нужно не ниже ${minDpi} DPI. Размер исходника: ${widthPx} x ${heightPx} px. Что сделать: заменить картинку на более крупную или уменьшить ее размер в макете.`
  };
}

function humanizeIssue(issue: Issue, locale: Locale): Pick<DisplayIssue, 'title' | 'message'> {
  const actual = objectValue(issue.actual);
  const expected = objectValue(issue.expected);
  if (locale === 'en') {
    switch (issue.code) {
      case 'SPOT_COLORS_FOUND':
        return {
          title: 'PDF contains spot colors',
          message:
            'Spot colors are separate inks or technical channels: Pantone, white ink, varnish, foil, cut contours, or other special layers. If no separate ink or technical layer is planned, convert these colors to process CMYK.'
        };
      case 'RGB_OBJECTS_FOUND':
        return {
          title: 'The layout contains RGB objects',
          message:
            'RGB is intended for screens, while print usually requires CMYK. Convert colors to the print provider CMYK profile during PDF export or convert images and objects before export.'
        };
      case 'FONT_NOT_EMBEDDED':
        return {
          title: 'Font is not embedded',
          message: `Font ${actual.name ?? issue.actual ?? 'unknown'} is not embedded in the PDF. Export the PDF with embedded fonts or convert text to outlines when required.`
        };
      case 'BLEED_BOX_MISSING':
        return {
          title: 'TrimBox or BleedBox is missing',
          message: `Page ${actual.page ?? issue.page ?? 'unknown'} does not contain enough TrimBox/BleedBox data to check bleed accurately. Export the PDF with correct page boxes.`
        };
      case 'BLEED_TOO_SMALL':
        return {
          title: 'Bleed is too small',
          message: `Page ${actual.page ?? issue.page ?? 'unknown'} has less bleed than the required ${expected.requiredMm ?? 'profile'} mm. Increase bleed and export the PDF with correct TrimBox/BleedBox.`
        };
      case 'BLEED_CONTENT_NOT_DETECTED':
        return {
          title: 'No content detected in bleed area',
          message: `Page ${actual.page ?? issue.page ?? 'unknown'} has page boxes, but parsed vector/image bounds do not extend past TrimBox. Extend backgrounds and edge-to-edge graphics into bleed.`
        };
      case 'SAFE_MARGIN_TEXT_TOO_CLOSE':
        return {
          title: 'Text is too close to the trim edge',
          message: `Page ${actual.page ?? issue.page ?? 'unknown'} contains text closer than ${expected.requiredMm ?? 'the required'} mm to the edge. Move important text and contacts inside the safe zone.`
        };
      case 'SAFE_MARGIN_OBJECT_TOO_CLOSE':
        return {
          title: 'Object is too close to the trim edge',
          message: `Page ${actual.page ?? issue.page ?? 'unknown'} contains vector/image objects closer than ${expected.requiredMm ?? 'the required'} mm to the trim edge. Move important objects inside the safe zone.`
        };
      case 'TOTAL_INK_LIMIT_EXCEEDED':
        return {
          title: 'CMYK total ink limit exceeded',
          message: `The PDF contains CMYK objects with total ink up to ${actual.maxFound ?? 'unknown'}%, while the profile limit is ${expected.maxTotalInkPercent ?? 'not specified'}%. For flexo this may cause poor drying, setoff, dirty print, or unstable color.`
        };
      case 'DIELINE_MISSING':
        return {
          title: 'Dieline is missing',
          message: `The PDF must contain a Dieline spot color: ${Array.isArray(expected.spotNames) ? expected.spotNames.join(', ') : 'Dieline'}. Add the die-cut contour as a separate technical spot color.`
        };
      case 'TOO_MANY_SPOT_COLORS':
        return {
          title: 'Too many spot colors',
          message: `Found ${actual.count ?? 'several'} spot colors, while the profile limit is ${expected.maxSpotColors ?? 'not specified'}. Reduce unnecessary spot colors or confirm the ink/technical plates with production.`
        };
      case 'CUT_CONTOUR_MISSING':
        return {
          title: 'Cut contour is missing',
          message: `The PDF must contain a cut contour spot color: ${Array.isArray(expected.spotNames) ? expected.spotNames.join(', ') : 'CutContour'}.`
        };
      case 'CUT_CONTOUR_NOT_VECTOR':
        return {
          title: 'Cut contour is not detected as a vector path',
          message: 'A cut spot color was found, but no vector path operators were detected for it. Create CutContour as a vector stroke/path, not as a raster image or flattened artwork.'
        };
      case 'CUT_CONTOUR_OVERPRINT_MISSING':
        return {
          title: 'Cut contour overprint is not detected',
          message: 'A cut spot color was found, but overprint was not detected on sampled cut objects. Enable overprint if the print provider requires it.'
        };
      case 'CUT_CONTOUR_NOT_CLOSED':
        return {
          title: 'Cut contour closed path is not detected',
          message: 'A cut spot color was found, but close-path operators were not detected. Close the cut path and avoid open contours before PDF export.'
        };
      case 'PDFX_STANDARD_MISSING':
        return {
          title: 'PDF/X standard not detected',
          message: `The profile expects PDF/X (${Array.isArray(expected.allowedStandards) ? expected.allowedStandards.join(' or ') : 'PDF/X-1a or PDF/X-4'}), but no PDF/X marker was found in metadata/catalog.`
        };
      case 'PDFX_STANDARD_NOT_ALLOWED':
        return {
          title: 'Unexpected PDF/X standard',
          message: `Detected PDF/X marker(s): ${Array.isArray(actual.standards) ? actual.standards.join(', ') : 'unknown'}. The selected profile does not allow this standard.`
        };
      case 'OUTPUT_INTENT_MISSING':
        return {
          title: 'Output intent is missing',
          message: 'No PDF OutputIntent was found. Production PDFs should include the intended print condition/profile.'
        };
      case 'PAGE_SIZE_MISMATCH':
        return {
          title: 'Page size does not match the profile',
          message: `Page ${actual.page ?? issue.page ?? 'unknown'} has size ${actual.widthMm ?? 'unknown'} x ${actual.heightMm ?? 'unknown'} mm, while the profile expects ${expected.widthMm ?? 'unknown'} x ${expected.heightMm ?? 'unknown'} mm.`
        };
      default:
        return { title: issue.title, message: issue.message };
    }
  }

  if (issue.code === 'SPOT_COLORS_FOUND') {
    return {
      title: 'В PDF есть spot colors',
      message: 'Spot color — это отдельная краска или технический цвет: Pantone, белила, лак, фольга, контур резки или другой специальный слой. Если вы не планировали отдельную краску или технический слой, такие цвета лучше перевести в обычный CMYK.'
    };
  }

  if (issue.code === 'RGB_OBJECTS_FOUND') {
    return {
      title: 'В макете есть RGB-объекты',
      message: 'RGB подходит для экрана, но для печати обычно нужен CMYK. Что сделать: при экспорте PDF выбрать конвертацию цветов в CMYK-профиль типографии или заранее перевести изображения и объекты в CMYK.'
    };
  }

  return { title: issue.title, message: issue.message };
}

function localizedFixHint(issue: Issue, locale: Locale): string | undefined {
  if (locale !== 'en') return issue.fixHint;
  switch (issue.code) {
    case 'LOW_IMAGE_DPI':
      return 'Replace the image with a higher-resolution version or reduce its physical size in the layout.';
    case 'RGB_OBJECTS_FOUND':
      return 'Convert the listed RGB objects to CMYK before sending the file to print.';
    case 'FONT_NOT_EMBEDDED':
      return 'Export the PDF with embedded fonts or convert text to outlines.';
    case 'BLEED_BOX_MISSING':
    case 'BLEED_TOO_SMALL':
      return 'Increase bleed and export the PDF with correct TrimBox/BleedBox.';
    case 'BLEED_CONTENT_NOT_DETECTED':
      return 'Extend backgrounds and edge-to-edge graphics past the trim line into bleed.';
    case 'SAFE_MARGIN_TEXT_TOO_CLOSE':
    case 'SAFE_MARGIN_OBJECT_TOO_CLOSE':
      return 'Move important text, logos, and objects inside the safe zone. Backgrounds may intentionally extend to the edge.';
    case 'TOTAL_INK_LIMIT_EXCEEDED':
      return 'Reduce TAC/Total Ink Coverage in separation settings or through the CMYK profile used for PDF export. For flexo, confirm the limit with production.';
    case 'SPOT_COLORS_FOUND':
      return 'Convert unnecessary spot colors to Process CMYK or confirm intentional technical/spot plates with production.';
    case 'TOO_MANY_SPOT_COLORS':
      return 'Remove unused spot colors or merge technical plates that are not required for production.';
    case 'DIELINE_MISSING':
      return 'Add the die-cut contour as a separate spot color with the exact name required by the print provider.';
    case 'CUT_CONTOUR_MISSING':
      return 'Add a vector cut contour with the spot color name required by the print provider.';
    case 'CUT_CONTOUR_NOT_VECTOR':
      return 'Create CutContour as a vector stroke/path, not as a raster image or flattened artwork.';
    case 'CUT_CONTOUR_OVERPRINT_MISSING':
      return 'Set the cut contour stroke to overprint if the print provider requires it.';
    case 'CUT_CONTOUR_NOT_CLOSED':
      return 'Close the cut path and avoid open contours before exporting PDF.';
    case 'PDFX_STANDARD_MISSING':
      return 'Export the file as PDF/X-1a or PDF/X-4 according to the print provider requirements.';
    case 'PDFX_STANDARD_NOT_ALLOWED':
      return 'Export the PDF using one of the PDF/X standards allowed by the selected profile.';
    case 'OUTPUT_INTENT_MISSING':
      return 'Export the PDF with the print provider ICC/profile output intent.';
    case 'PAGE_SIZE_MISMATCH':
      return 'Check the document size and export the PDF in the format selected in the check profile.';
    default:
      return issue.fixHint;
  }
}

function meaningfulSpotColors(values: unknown[]): string[] {
  return values.map(String).filter((value) => !['All', 'None'].includes(value));
}

function isOnlyTechnicalSpotIssue(issue: Issue): boolean {
  if (issue.code !== 'SPOT_COLORS_FOUND') return false;
  const actual = Array.isArray(issue.actual) ? issue.actual : [];
  return meaningfulSpotColors(actual).length === 0;
}

function buildDisplayIssues(report: PreflightReport, previewUrl: string | undefined, locale: Locale): DisplayIssue[] {
  const baseUrl = jobBaseUrl(previewUrl);
  let lowDpiFallbackIndex = 0;

  return report.issues.filter((issue) => !isOnlyTechnicalSpotIssue(issue)).map((issue, index) => {
    if (issue.code === 'LOW_IMAGE_DPI') {
      const actual = objectValue(issue.actual);
      const imageIndex = numberValue(actual.imageIndex ?? actual.index) ?? (lowDpiFallbackIndex += 1);
      const human = humanizeLowDpi(issue, imageIndex, locale);
      return {
        number: index + 1,
        issue,
        issueKey: issueKey(issue, index),
        imageIndex,
        thumbnailUrl: imageThumbUrl(baseUrl, imageIndex),
        fixHint: localizedFixHint(issue, locale),
        ...human
      };
    }

    return {
      number: index + 1,
      issue,
      issueKey: issueKey(issue, index),
      fixHint: localizedFixHint(issue, locale),
      ...humanizeIssue(issue, locale)
    };
  });
}

function renderTechnicalDetails(issue: Issue, locale: Locale): string {
  if (issue.actual === undefined && issue.expected === undefined) return '';
  return `<details class="technical">
    <summary>${locale === 'en' ? 'Technical details' : 'Технические детали'}</summary>
    ${
      issue.expected !== undefined
        ? `<div><strong>${locale === 'en' ? 'Expected' : 'Ожидалось'}</strong><pre>${escapeHtml(formatValue(issue.expected, locale))}</pre></div>`
        : ''
    }
    ${
      issue.actual !== undefined
        ? `<div><strong>${locale === 'en' ? 'Actual' : 'Фактически'}</strong><pre>${escapeHtml(formatValue(issue.actual, locale))}</pre></div>`
        : ''
    }
  </details>`;
}

function rgbObjectsFromIssue(issue: Issue): Array<{ objectId: string; context?: string }> {
  const actual = objectValue(issue.actual);
  const rgbObjects = actual.rgbObjects;
  return Array.isArray(rgbObjects)
    ? rgbObjects
        .map((item) => objectValue(item))
        .filter((item) => typeof item.objectId === 'string')
        .map((item) => ({ objectId: String(item.objectId), context: item.context ? String(item.context) : undefined }))
    : [];
}

function rgbImagesFromIssue(issue: Issue): Array<{ imageIndex: number; page: number; widthPx?: number; heightPx?: number; xPpi?: number; yPpi?: number }> {
  const actual = objectValue(issue.actual);
  const rgbImages = actual.rgbImages;
  return Array.isArray(rgbImages)
    ? rgbImages
        .map((item) => objectValue(item))
        .map((item) => ({
          imageIndex: numberValue(item.imageIndex) ?? 0,
          page: numberValue(item.page) ?? 0,
          widthPx: numberValue(item.widthPx),
          heightPx: numberValue(item.heightPx),
          xPpi: numberValue(item.xPpi),
          yPpi: numberValue(item.yPpi)
        }))
        .filter((item) => item.imageIndex > 0 && item.page > 0)
    : [];
}

function renderRgbVisuals(issue: Issue, previewUrl: string | undefined, locale: Locale): string {
  if (issue.code !== 'RGB_OBJECTS_FOUND') return '';
  const baseUrl = jobBaseUrl(previewUrl);
  const rgbImages = rgbImagesFromIssue(issue);
  const objects = rgbObjectsFromIssue(issue);
  const pages = [
    ...new Set(
      rgbImages.length > 0
        ? rgbImages.map((image) => image.page)
        : objects.length > 0
          ? [1]
          : []
    )
  ];

  const imageCards = rgbImages
    .map(
      (image) => `<article class="rgb-card">
        <div class="thumb">
          ${baseUrl ? `<img src="${escapeHtml(`${baseUrl}/images/${image.imageIndex}`)}" alt="${locale === 'en' ? 'RGB image' : 'RGB-изображение'} ${image.imageIndex}">` : `<span>${locale === 'en' ? 'No thumbnail' : 'Нет миниатюры'}</span>`}
        </div>
        <div>
          <h3>${locale === 'en' ? 'RGB image' : 'RGB-изображение'} #${image.imageIndex}</h3>
          <p>${locale === 'en' ? `Page ${image.page}. This image is stored in RGB and should be converted to CMYK before print.` : `Страница ${image.page}. Это изображение сохранено в RGB, его нужно перевести в CMYK перед печатью.`}</p>
          ${
            image.widthPx && image.heightPx
              ? `<p class="muted">${locale === 'en' ? 'Source size' : 'Размер исходника'}: ${image.widthPx} x ${image.heightPx} px${image.xPpi && image.yPpi ? `, ${image.xPpi} x ${image.yPpi} DPI` : ''}.</p>`
              : ''
          }
        </div>
      </article>`
    )
    .join('');

  const pageCards = pages
    .map((page) => {
      const preview = baseUrl ? pagePreviewUrl(baseUrl, page) : undefined;
      return `<article class="rgb-page-card">
        <h3>${locale === 'en' ? 'Page' : 'Страница'} ${page}</h3>
        ${preview ? `<img class="page-preview" src="${escapeHtml(preview)}" alt="${locale === 'en' ? `Page ${page} with RGB objects` : `Страница ${page} с RGB-объектами`}">` : ''}
      </article>`;
    })
    .join('');

  if (!imageCards && !pageCards) {
    return `<div class="rgb-visual-list">
      <strong>${locale === 'en' ? 'Where to find RGB' : 'Где искать RGB'}</strong>
      <p class="muted">${locale === 'en' ? 'The PDF reports RGB content, but the current tools could not extract a clear fragment. Check PDF export settings and enable conversion of all colors to CMYK.' : 'PDF сообщает, что RGB есть, но текущими инструментами не удалось получить понятный фрагмент. Проверьте экспорт PDF: включите конвертацию всех цветов в CMYK.'}</p>
    </div>`;
  }

  return `<div class="rgb-visual-list">
    <strong>${locale === 'en' ? 'Where to find RGB' : 'Где искать RGB'}</strong>
    <p class="muted">${locale === 'en' ? 'Pages and extracted RGB images are shown below when available. Exact coordinates for RGB vectors are not detected yet.' : 'Ниже показаны страницы и, если удалось извлечь, сами изображения в RGB. Точные координаты RGB-векторов MVP пока не определяет.'}</p>
    ${pageCards ? `<div class="rgb-page-grid">${pageCards}</div>` : ''}
    ${imageCards ? `<div class="rgb-grid">${imageCards}</div>` : ''}
  </div>`;
}

function renderPreview(previewUrl: string | undefined, locale: Locale): string {
  if (!previewUrl) return '';
  return `<h2>${locale === 'en' ? 'First page preview' : 'Preview первой страницы'}</h2>
    <img class="preview" src="${escapeHtml(previewUrl)}" alt="${locale === 'en' ? 'First page preview' : 'Preview первой страницы'}">`;
}

function renderPageBreakdown(report: PreflightReport, displayIssues: DisplayIssue[], previewUrl: string | undefined, locale: Locale): string {
  const baseUrl = jobBaseUrl(previewUrl);
  if (!baseUrl || report.document.pageSizes.length === 0) return '';

  const cards = report.document.pageSizes
    .map((page) => {
      const pageIssues = displayIssues.filter((displayIssue) => issuePage(displayIssue) === page.page);
      const rows = pageIssues
        .map((displayIssue) => `<li><a href="#issue-${displayIssue.number}">#${displayIssue.number} ${escapeHtml(displayIssue.title)}</a></li>`)
        .join('');
      const preview = pagePreviewUrl(baseUrl, page.page);

      return `<article class="page-card">
        <h3>${locale === 'en' ? 'Page' : 'Страница'} ${page.page}</h3>
        ${preview ? `<img class="page-preview" src="${escapeHtml(preview)}" alt="${locale === 'en' ? `Page ${page.page} preview` : `Preview страницы ${page.page}`}">` : ''}
        ${
          pageIssues.length > 0
            ? `<p class="muted">${locale === 'en' ? 'Issues on this page' : 'Замечаний на странице'}: ${pageIssues.length}</p><ul>${rows}</ul>`
            : `<p class="muted">${locale === 'en' ? 'No local issues on this page.' : 'На этой странице локальных замечаний нет.'}</p>`
        }
      </article>`;
    })
    .join('');

  const documentIssues = displayIssues.filter((displayIssue) => issuePage(displayIssue) === undefined);
  const documentBlock =
    documentIssues.length > 0
      ? `<p class="muted">${locale === 'en' ? 'Document-wide issues' : 'Есть замечания ко всему документу'}: ${documentIssues
          .map((displayIssue) => `<a href="#issue-${displayIssue.number}">#${displayIssue.number}</a>`)
          .join(', ')}.</p>`
      : '';

  return `<h2>${locale === 'en' ? 'Page-by-page breakdown' : 'Разбор по страницам'}</h2>
    <p class="muted">${locale === 'en' ? 'Each page is shown separately. Issues specific to the page are listed below its preview.' : 'Каждая страница показана отдельно. Под preview перечислены замечания, которые относятся именно к этой странице.'}</p>
    <div class="page-grid">${cards}</div>
    ${documentBlock}`;
}

function renderImageCards(displayIssues: DisplayIssue[], locale: Locale): string {
  const imageIssues = displayIssues.filter((displayIssue) => displayIssue.issue.code === 'LOW_IMAGE_DPI');
  if (imageIssues.length === 0) return '';

  const cards = imageIssues
    .map(
      (displayIssue) => `<article class="image-card" id="image-${displayIssue.imageIndex}">
        <div class="thumb">
          ${
            displayIssue.thumbnailUrl
              ? `<img src="${escapeHtml(displayIssue.thumbnailUrl)}" alt="${locale === 'en' ? 'Image' : 'Картинка'} #${displayIssue.imageIndex}">`
              : `<span>${locale === 'en' ? 'No thumbnail' : 'Нет миниатюры'}</span>`
          }
        </div>
        <div>
          <h3><span class="issue-number">${displayIssue.number}</span>${escapeHtml(displayIssue.title)}</h3>
          <p>${escapeHtml(displayIssue.message)}</p>
          <a href="#issue-${displayIssue.number}">${locale === 'en' ? 'Open issue' : 'Открыть замечание'}</a>
        </div>
      </article>`
    )
    .join('');

  return `<h2>${locale === 'en' ? 'Problem images' : 'Проблемные картинки'}</h2>
    <p class="muted">${locale === 'en' ? 'Images that fail the resolution check are shown below. Use the thumbnail, page number, and issue number to find them.' : 'Ниже показаны сами изображения, которые не проходят по разрешению. Ориентируйтесь на миниатюру, номер страницы и номер замечания.'}</p>
    <div class="image-grid">${cards}</div>`;
}

function renderSpotHelp(report: PreflightReport, locale: Locale): string {
  const spots = meaningfulSpotColors(report.document.spotColors);
  if (spots.length === 0) return '';
  const spotList = spots.map((value) => `<span class="chip">${escapeHtml(value)}</span>`).join('');

  if (locale === 'en') {
    return `<section class="help-box">
    <h2>What spot colors are and how to avoid surprises</h2>
    <p>Spot colors are not regular CMYK colors: they are separate inks or technical channels. They are used for Pantone colors, white ink, varnish, foil, die cutting, CutContour, and other special operations.</p>
    <p>If no separate ink or technical layer is planned, spot colors can create extra plates or production errors.</p>
    <p><strong>Found in this PDF:</strong></p>
    <div class="chips">${spotList}</div>
    <p><strong>How to avoid it:</strong> in Illustrator/InDesign, check Swatches and convert unnecessary spot colors to Process CMYK. During PDF export, enable color conversion to CMYK unless the print profile requires Pantone, white ink, varnish, or a cutting contour.</p>
    <p>If the spot color is intentional, keep it and confirm the exact name with production. Cutting layers often use names like CutContour, Dieline, or DieCut.</p>
  </section>`;
  }

  return `<section class="help-box">
    <h2>Что такое spot colors и как их избежать</h2>
    <p>Spot colors — это не обычные CMYK-цвета, а отдельные краски или технические каналы. Они нужны для Pantone, белил, лака, фольги, высечки, CutContour и других специальных операций.</p>
    <p>Если вы не планировали такую отдельную краску или технический слой, spot colors могут привести к лишним печатным формам или ошибкам на производстве.</p>
    <p><strong>Что найдено в этом PDF:</strong></p>
    <div class="chips">${spotList}</div>
    <p><strong>Как избежать:</strong> в Illustrator/InDesign проверьте Swatches/Образцы и замените лишние spot colors на Process CMYK. При экспорте PDF включите конвертацию цветов в CMYK, если профиль типографии не требует Pantone, белила, лака или контура резки.</p>
    <p>Если spot color нужен специально, оставьте его и согласуйте точное имя с типографией. Для резки часто используют имена вроде CutContour, Dieline или DieCut.</p>
  </section>`;
}

function renderSpotTechnicalSection(report: PreflightReport): string {
  const spots = meaningfulSpotColors(report.document.spotColors);
  if (spots.length === 0) return '';
  return `<h2>Spot colors</h2>
    <div class="chips">${spots.map((value) => `<span class="chip">${escapeHtml(value)}</span>`).join('')}</div>`;
}

function renderShareBoxWithRetention(options: HtmlReportOptions): string {
  if (!options.shareUrl) return '';
  const locale = options.locale ?? 'ru';
  const expiresAt = options.expiresAt ? new Date(options.expiresAt).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU') : undefined;
  const retentionDays = options.retentionDays && Number.isFinite(options.retentionDays) ? Math.min(7, Math.max(1, Math.round(options.retentionDays))) : undefined;
  const retentionText =
    locale === 'en'
      ? retentionDays === 1
        ? '1 day'
        : retentionDays
          ? `${retentionDays} days`
          : 'the selected period'
      : retentionDays === 1
        ? '1 сутки'
        : retentionDays
          ? `${retentionDays} суток`
          : 'выбранный срок';
  const title = locale === 'en' ? 'Report link' : 'Ссылка на отчет';
  const help =
    locale === 'en'
      ? `This link can be shared without login. The report is stored for ${retentionText}${expiresAt ? `, until ${expiresAt}` : ''}.`
      : `Этой ссылкой можно поделиться без логина. Отчет хранится ${retentionText}${expiresAt ? `, до ${expiresAt}` : ''}.`;
  const copy = locale === 'en' ? 'Copy link' : 'Скопировать ссылку';
  return `<section class="share-box">
    <strong>${escapeHtml(title)}</strong>
    <p class="muted">${escapeHtml(help)}</p>
    <div class="share-link-row">
      <code data-share-url>${escapeHtml(options.shareUrl)}</code>
      <button type="button" class="share-copy-button" data-share-copy data-share-url-value="${escapeHtml(options.shareUrl)}">${escapeHtml(copy)}</button>
    </div>
  </section>`;
}

function renderReportToolbar(report: PreflightReport, issueCount: number, locale: Locale): string {
  const labels = issueStatusLabels(locale);
  const text =
    locale === 'en'
      ? {
          aria: 'Report filters',
          count: 'Issues',
          help: 'Filter the list by severity or workflow status.',
          all: 'All',
          errors: 'Errors',
          warnings: 'Warnings',
          empty: 'No issues match this filter.'
        }
      : {
          aria: 'Фильтры отчета',
          count: 'Замечания',
          help: 'Фильтруйте список по критичности или рабочему статусу.',
          all: 'Все',
          errors: 'Ошибки',
          warnings: 'Предупреждения',
          empty: 'По этому фильтру замечаний нет.'
        };
  return `<section class="report-toolbar" aria-label="${escapeHtml(text.aria)}">
    <div>
      <strong>${escapeHtml(text.count)}: ${issueCount}</strong>
      <p class="muted">${escapeHtml(text.help)}</p>
    </div>
    <div class="report-filter-buttons">
      <button type="button" class="report-filter-button active" data-report-filter="all">${escapeHtml(text.all)}</button>
      <button type="button" class="report-filter-button" data-report-filter="severity:error">${escapeHtml(text.errors)} ${report.summary.errors}</button>
      <button type="button" class="report-filter-button" data-report-filter="severity:warning">${escapeHtml(text.warnings)} ${report.summary.warnings}</button>
      <button type="button" class="report-filter-button" data-report-filter="workflow:todo">${escapeHtml(labels.todo)}</button>
      <button type="button" class="report-filter-button" data-report-filter="workflow:in_progress">${escapeHtml(labels.in_progress)}</button>
      <button type="button" class="report-filter-button" data-report-filter="workflow:done">${escapeHtml(labels.done)}</button>
      <button type="button" class="report-filter-button" data-report-filter="workflow:needs_help">${escapeHtml(labels.needs_help)}</button>
    </div>
    <p class="muted" id="report-filter-empty" hidden>${escapeHtml(text.empty)}</p>
  </section>`;
}

export function renderHtmlReport(report: PreflightReport, optionsOrPreviewUrl?: HtmlReportOptions | string): string {
  const options: HtmlReportOptions =
    typeof optionsOrPreviewUrl === 'string' ? { previewUrl: optionsOrPreviewUrl } : (optionsOrPreviewUrl ?? {});
  const locale = options.locale ?? 'ru';
  const previewUrl = options.previewUrl;
  const displayIssues = buildDisplayIssues(report, previewUrl, locale);
  const imageIssueRows = displayIssues
    .filter((displayIssue) => displayIssue.issue.code === 'LOW_IMAGE_DPI')
    .map(
      (displayIssue) => `
        <article id="issue-${displayIssue.number}" class="issue warning ${issueWorkflowClass(displayIssue, options)}" data-report-issue data-severity="warning" data-workflow-status="${escapeHtml(options.issueStatuses?.[displayIssue.issueKey] ?? 'todo')}">
          <div class="issue-head">
            <strong class="issue-title"><span class="issue-number">${displayIssue.number}</span>${escapeHtml(displayIssue.title)}</strong>
            <span>изображение</span>
          </div>
          ${renderIssueStatusControl(displayIssue, options)}
          <p>${escapeHtml(displayIssue.message)}</p>
          ${displayIssue.fixHint ? `<p class="hint">${escapeHtml(displayIssue.fixHint)}</p>` : ''}
          ${renderTechnicalDetails(displayIssue.issue, locale)}
        </article>`
    )
    .join('');

  const issueRows = displayIssues
    .filter((displayIssue) => displayIssue.issue.code !== 'LOW_IMAGE_DPI')
    .map(
      (displayIssue) => `
        <article id="issue-${displayIssue.number}" class="issue ${issueClass(displayIssue.issue.severity)} ${issueWorkflowClass(displayIssue, options)}" data-report-issue data-severity="${escapeHtml(displayIssue.issue.severity)}" data-workflow-status="${escapeHtml(options.issueStatuses?.[displayIssue.issueKey] ?? 'todo')}">
          <div class="issue-head">
            <strong class="issue-title"><span class="issue-number">${displayIssue.number}</span>${escapeHtml(displayIssue.title)}</strong>
            <span>${escapeHtml(displayIssue.issue.severity)}</span>
          </div>
          ${renderIssueStatusControl(displayIssue, options)}
          <p>${escapeHtml(displayIssue.message)}</p>
          ${renderRgbVisuals(displayIssue.issue, previewUrl, locale)}
          ${displayIssue.fixHint ? `<p class="hint">${escapeHtml(displayIssue.fixHint)}</p>` : ''}
          ${renderTechnicalDetails(displayIssue.issue, locale)}
        </article>`
    )
    .join('');

  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Preflight report</title>
  <style>
    :root { color-scheme: light; --ink:#1d1d1f; --muted:#6e6e73; --line:#d7d7dc; --ok:#248a3d; --warn:#b56a00; --err:#d70015; --paper:#fff; --bg:#f5f5f7; --soft:#fbfbfd; --accent:#007aff; --shadow:0 12px 32px rgba(0,0,0,.08); }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--bg); color:var(--ink); font:14px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Arial, sans-serif; }
    .page { width:210mm; min-height:297mm; margin:18px auto; padding:18mm; background:var(--paper); border:1px solid rgba(0,0,0,.08); border-radius:8px; box-shadow:var(--shadow); }
    header { display:flex; justify-content:space-between; gap:24px; border-bottom:1px solid var(--line); padding-bottom:18px; }
    h1 { margin:0; font-size:30px; line-height:1.12; letter-spacing:0; font-weight:750; }
    h2 { margin:26px 0 12px; font-size:17px; letter-spacing:0; font-weight:750; }
    h3 { margin:0 0 8px; font-size:15px; letter-spacing:0; font-weight:700; }
    .status { text-align:right; font-size:18px; font-weight:700; }
    .status.passed { color:var(--ok); } .status.passed_with_warnings { color:var(--warn); } .status.failed { color:var(--err); }
    .meta { margin-top:10px; color:var(--muted); }
    .summary { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin:22px 0; }
    .metric { border:1px solid var(--line); border-radius:8px; padding:14px; background:var(--soft); }
    .metric strong { display:block; font-size:26px; line-height:1.1; }
    .preview { display:block; max-width:100%; max-height:120mm; border:1px solid var(--line); border-radius:8px; object-fit:contain; background:#f8fafc; }
    .page-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    .page-card { border:1px solid var(--line); border-radius:8px; background:var(--soft); padding:12px; break-inside:avoid; }
    .page-card ul { margin:8px 0 0 18px; padding:0; }
    .page-preview { display:block; width:100%; max-height:90mm; object-fit:contain; border:1px solid var(--line); border-radius:8px; background:#fff; }
    .help-box { border:1px solid var(--line); border-radius:8px; background:#f8fafc; padding:14px; margin:16px 0; }
    .image-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    .image-card { display:grid; grid-template-columns:120px 1fr; gap:12px; border:1px solid var(--line); border-radius:8px; padding:12px; background:var(--soft); break-inside:avoid; }
    .thumb { width:120px; height:120px; display:grid; place-items:center; border:1px solid var(--line); border-radius:8px; background:#fff; overflow:hidden; color:var(--muted); }
    .thumb img { max-width:100%; max-height:100%; object-fit:contain; }
    .issue { border:1px solid var(--line); border-left:4px solid var(--line); border-radius:8px; padding:12px 14px; margin:10px 0; background:var(--soft); break-inside:avoid; }
    .issue.error { border-color:var(--err); } .issue.warning { border-color:var(--warn); } .issue.info { border-color:var(--ok); }
    .issue-head { display:flex; justify-content:space-between; gap:12px; }
    .issue-head span, .hint, .muted { color:var(--muted); }
    .share-box { border:1px solid var(--line); border-radius:8px; background:#f8fafc; padding:14px; margin:18px 0; }
    .share-link-row { display:grid; grid-template-columns:1fr auto; gap:8px; align-items:center; margin-top:8px; }
    .share-box code { display:block; min-width:0; overflow:auto; white-space:nowrap; padding:9px; border:1px solid var(--line); border-radius:8px; background:#fff; }
    .share-copy-button { min-height:38px; border:1px solid var(--accent); border-radius:8px; background:var(--accent); color:#fff; padding:8px 12px; font:inherit; font-weight:700; cursor:pointer; }
    .share-copy-button:hover { filter:brightness(.96); }
    .share-copy-button.copied { background:var(--ok); border-color:var(--ok); }
    .report-toolbar { position:sticky; top:0; z-index:5; border:1px solid var(--line); border-radius:8px; background:rgba(255,255,255,.96); padding:14px; margin:18px 0; backdrop-filter:saturate(180%) blur(14px); }
    .report-toolbar strong { display:block; margin-bottom:2px; }
    .report-toolbar p { margin:0; }
    .report-filter-buttons { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
    .report-filter-button { border:1px solid var(--line); border-radius:999px; background:#fff; color:var(--ink); padding:7px 10px; font:inherit; font-size:13px; font-weight:700; cursor:pointer; }
    .report-filter-button:hover { border-color:var(--accent); }
    .report-filter-button.active { background:var(--accent); border-color:var(--accent); color:#fff; }
    .issue.filtered-out { display:none; }
    .issue.workflow-todo { background:#fffaf0; }
    .issue.workflow-in_progress { background:#eef5ff; }
    .issue.workflow-done { background:#f0fff4; opacity:.82; }
    .issue.workflow-needs_help { background:#fff1f2; }
    .issue-status-control { display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin:10px 0; color:var(--muted); font-size:13px; font-weight:650; }
    .issue-status-buttons { display:inline-flex; flex-wrap:wrap; gap:6px; }
    .issue-status-button { border:1px solid var(--line); border-radius:8px; background:#fff; color:var(--ink); padding:6px 9px; font:inherit; cursor:pointer; }
    .issue-status-button:hover { border-color:var(--accent); }
    .issue-status-button.active { background:var(--accent); border-color:var(--accent); color:#fff; }
    .issue-status-button[disabled] { opacity:.55; cursor:wait; }
    .issue-number { display:inline-grid; place-items:center; width:26px; height:26px; flex:0 0 auto; margin-right:8px; border-radius:50%; background:var(--accent); color:#fff; font-weight:700; }
    .issue-title { display:inline-flex; align-items:center; gap:0; }
    .technical { margin-top:8px; color:var(--muted); }
    .technical pre { margin:4px 0 8px; padding:9px; white-space:pre-wrap; background:#fff; border:1px solid var(--line); border-radius:8px; font:12px/1.4 Consolas, monospace; color:var(--ink); }
    .rgb-visual-list { margin:12px 0; padding:12px; border:1px solid var(--line); border-radius:8px; background:#fff; }
    .rgb-page-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:10px; }
    .rgb-page-card { border:1px solid var(--line); border-radius:8px; background:var(--soft); padding:10px; break-inside:avoid; }
    .rgb-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:12px; }
    .rgb-card { display:grid; grid-template-columns:120px 1fr; gap:12px; border:1px solid var(--line); border-radius:8px; padding:12px; background:var(--soft); break-inside:avoid; }
    table { width:100%; border-collapse:separate; border-spacing:0; margin-top:8px; border:1px solid var(--line); border-radius:8px; overflow:hidden; }
    th, td { border-bottom:1px solid var(--line); padding:8px 10px; text-align:left; }
    tr:last-child td { border-bottom:0; }
    th { background:#f5f5f7; color:var(--muted); font-size:13px; font-weight:650; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chip { border:1px solid var(--line); border-radius:999px; padding:4px 8px; background:var(--soft); }
    @media (max-width:720px) { .page { width:auto; margin:0; padding:18px; } .page-grid, .image-grid, .image-card, .rgb-page-grid, .rgb-grid, .rgb-card, .share-link-row { grid-template-columns:1fr; } .thumb { width:100%; } .report-toolbar { position:static; } }
    @media print {
      body { background:#fff; }
      .page { width:auto; min-height:auto; margin:0; padding:12mm; box-shadow:none; }
      header, h2, h3 { break-after:avoid; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <div>
        <h1>${locale === 'en' ? 'Preflight report' : 'Preflight отчет'}</h1>
        <div class="meta">
          ${locale === 'en' ? 'File' : 'Файл'}: ${escapeHtml(report.fileName ?? 'PDF')}<br>
          ${locale === 'en' ? 'Profile' : 'Профиль'}: ${escapeHtml(report.profileName)}<br>
          ${locale === 'en' ? 'Date' : 'Дата'}: ${escapeHtml(new Date(report.generatedAt).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU'))}
        </div>
      </div>
      <div class="status ${report.status}">${escapeHtml(printStatusText(report))}<br><span class="muted">${statusText(report.status, locale)}</span></div>
    </header>

    <section class="summary">
      <div class="metric"><strong>${report.summary.errors}</strong>${locale === 'en' ? 'Errors' : 'Ошибки'}</div>
      <div class="metric"><strong>${report.summary.warnings}</strong>${locale === 'en' ? 'Warnings' : 'Предупреждения'}</div>
      <div class="metric"><strong>${report.summary.infos}</strong>${locale === 'en' ? 'Info' : 'Информация'}</div>
    </section>

    ${renderShareBoxWithRetention(options)}
    ${renderReportToolbar(report, displayIssues.length, locale)}

    ${renderPreview(previewUrl, locale)}
    ${renderPageBreakdown(report, displayIssues, previewUrl, locale)}
    ${renderImageCards(displayIssues, locale)}
    ${renderSpotHelp(report, locale)}

    ${imageIssueRows ? `<h2>${locale === 'en' ? 'What to fix on pages' : 'Что исправить на страницах'}</h2>${imageIssueRows}` : ''}
    ${issueRows ? `<h2>${locale === 'en' ? 'Document-wide issues' : 'Замечания ко всему документу'}</h2>${issueRows}` : ''}
    ${displayIssues.length === 0 ? `<p class="muted">${locale === 'en' ? 'No issues found.' : 'Замечаний нет.'}</p>` : ''}
  </main>
  <script>
    const reportUi = ${jsonForScript({
      copied: locale === 'en' ? 'Copied' : 'Скопировано',
      copy: locale === 'en' ? 'Copy link' : 'Скопировать ссылку',
      copyFailed: locale === 'en' ? 'Could not copy' : 'Не удалось скопировать',
      statusFailed:
        locale === 'en' ? 'Could not save status. Please try again.' : 'Не удалось сохранить статус. Попробуйте еще раз.'
    })};
    async function copyReportLink(button) {
      const value = button.dataset.shareUrlValue || document.querySelector('[data-share-url]')?.textContent || window.location.href;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(value);
        } else {
          const input = document.createElement('textarea');
          input.value = value;
          input.setAttribute('readonly', '');
          input.style.position = 'fixed';
          input.style.left = '-9999px';
          document.body.appendChild(input);
          input.select();
          document.execCommand('copy');
          input.remove();
        }
        const previous = button.textContent;
        button.textContent = reportUi.copied;
        button.classList.add('copied');
        window.setTimeout(() => {
          button.textContent = previous || reportUi.copy;
          button.classList.remove('copied');
        }, 1800);
      } catch {
        button.textContent = reportUi.copyFailed;
        window.setTimeout(() => { button.textContent = reportUi.copy; }, 1800);
      }
    }

    document.querySelectorAll('[data-share-copy]').forEach((button) => {
      button.addEventListener('click', () => copyReportLink(button));
    });

    let activeReportFilter = 'all';
    function issueMatchesFilter(issue, filter) {
      if (filter === 'all') return true;
      const [kind, value] = filter.split(':');
      if (kind === 'severity') return issue.dataset.severity === value;
      if (kind === 'workflow') return issue.dataset.workflowStatus === value;
      return true;
    }
    function applyReportFilter(filter) {
      activeReportFilter = filter;
      const issues = [...document.querySelectorAll('[data-report-issue]')];
      let visible = 0;
      issues.forEach((issue) => {
        const show = issueMatchesFilter(issue, filter);
        issue.classList.toggle('filtered-out', !show);
        if (show) visible += 1;
      });
      document.querySelectorAll('[data-report-filter]').forEach((button) => {
        button.classList.toggle('active', button.dataset.reportFilter === filter);
      });
      const empty = document.getElementById('report-filter-empty');
      if (empty) empty.hidden = visible > 0;
    }
    document.querySelectorAll('[data-report-filter]').forEach((button) => {
      button.addEventListener('click', () => applyReportFilter(button.dataset.reportFilter || 'all'));
    });

    const workflowClasses = ['workflow-todo', 'workflow-in_progress', 'workflow-done', 'workflow-needs_help'];
    document.querySelectorAll('[data-issue-status-control]').forEach((control) => {
      const endpoint = control.dataset.endpoint;
      const issueKey = control.dataset.issueKey;
      const issueCard = control.closest('.issue');
      const buttons = [...control.querySelectorAll('[data-issue-status-button]')];

      buttons.forEach((button) => {
        button.addEventListener('click', async () => {
          const status = button.dataset.status;
          if (!endpoint || !issueKey || !status || button.classList.contains('active')) return;
          buttons.forEach((item) => { item.disabled = true; });
          try {
            const response = await fetch(endpoint, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ issueKey, status })
            });
            if (!response.ok) throw new Error('status update failed');
            buttons.forEach((item) => item.classList.toggle('active', item === button));
            issueCard?.classList.remove(...workflowClasses);
            issueCard?.classList.add('workflow-' + status);
            if (issueCard) issueCard.dataset.workflowStatus = status;
            control.dataset.currentStatus = status;
            applyReportFilter(activeReportFilter);
          } catch {
            alert(reportUi.statusFailed);
          } finally {
            buttons.forEach((item) => { item.disabled = false; });
          }
        });
      });
    });
  </script>
</body>
</html>`;
}
