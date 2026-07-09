import { escapeHtml } from '../reports/renderHtmlReport.js';
import { languageSwitcherUrl, profileLocaleText, type Locale } from '../i18n.js';

type ProfileView = {
  id: string;
  name: string;
  description: string | null;
  config: unknown;
  isBuiltin: boolean;
};

type JobView = {
  id: string;
  status: string;
  error?: string | null;
  report?: unknown;
  previewPath?: string | null;
};

type ProcessingLogView = {
  id: string;
  jobId: string;
  fileName: string | null;
  fileSizeBytes: number | null;
  browserFingerprint: string;
  ip: string | null;
  userAgent: string | null;
  link: string | null;
  status: string;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const UI = {
  ru: {
    siteDescription:
      'pre-press.pro автоматически проверяет PDF-макеты перед печатью: цвета, шрифты, вылеты, изображения, технические слои и готовность файла к производству.',
    socialTitle: 'pre-press.pro — автоматическая проверка макетов перед печатью',
    socialImageAlt: 'pre-press.pro: автоматическая проверка макетов перед печатью',
    navUpload: 'Загрузка',
    navProfiles: 'Профили',
    navLogs: 'Логи',
    language: 'Язык',
    uploadTitle: 'Проверить PDF перед печатью',
    profilesTitle: 'Профили типографий',
    newProfileTitle: 'Новый профиль',
    logsTitle: 'Логи обработки',
    standardProfile: 'Стандартный',
    customProfile: 'Пользовательский',
    profile: 'Профиль',
    type: 'Тип',
    description: 'Описание',
    actions: 'Действия',
    open: 'Открыть',
    back: 'Назад',
    downloadJson: 'Скачать JSON',
    searchProfiles: 'Поиск по профилям',
    all: 'Все',
    builtin: 'Стандартные',
    custom: 'Пользовательские',
    currentLanguage: 'Текущий язык',
    russian: 'RU',
    english: 'EN',
    allLanguages: 'Все языки',
    nothingFound: 'Ничего не найдено.',
    technicalJson: 'Технический JSON',
    keyParameters: 'Ключевые параметры',
    activeChecks: 'Активные проверки',
    additional: 'Дополнительно',
    printProfile: 'print profile',
    anySize: 'any size',
    cmykOnly: 'CMYK only'
  },
  en: {
    siteDescription:
      'pre-press.pro automatically checks print-ready PDF files: colors, fonts, bleed, images, technical layers and production readiness.',
    socialTitle: 'pre-press.pro — automated preflight checks for print files',
    socialImageAlt: 'pre-press.pro: automated preflight checks for print files',
    navUpload: 'Upload',
    navProfiles: 'Profiles',
    navLogs: 'Logs',
    language: 'Language',
    uploadTitle: 'Check a PDF before print',
    profilesTitle: 'Print profiles',
    newProfileTitle: 'New profile',
    logsTitle: 'Processing logs',
    standardProfile: 'Standard',
    customProfile: 'Custom',
    profile: 'Profile',
    type: 'Type',
    description: 'Description',
    actions: 'Actions',
    open: 'Open',
    back: 'Back',
    downloadJson: 'Download JSON',
    searchProfiles: 'Search profiles',
    all: 'All',
    builtin: 'Standard',
    custom: 'Custom',
    currentLanguage: 'Current language',
    russian: 'RU',
    english: 'EN',
    allLanguages: 'All languages',
    nothingFound: 'Nothing found.',
    technicalJson: 'Technical JSON',
    keyParameters: 'Key parameters',
    activeChecks: 'Active checks',
    additional: 'Additional',
    printProfile: 'print profile',
    anySize: 'any size',
    cmykOnly: 'CMYK only'
  }
} satisfies Record<Locale, Record<string, string>>;

const SITE_DESCRIPTION =
  'pre-press.pro автоматически проверяет PDF-макеты перед печатью: цвета, шрифты, вылеты, изображения, технические слои и готовность файла к производству.';
const SITE_URL = 'https://pre-press.pro';
const SITE_SOCIAL_TITLE = 'pre-press.pro — автоматическая проверка макетов перед печатью';
const SITE_SOCIAL_IMAGE = `${SITE_URL}/og-image.png`;
const SITE_SOCIAL_IMAGE_ALT = 'pre-press.pro: автоматическая проверка макетов перед печатью';

function formatBytes(value: number | null): string {
  if (!value) return 'не указано';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round((value / 1024) * 10) / 10} KB`;
  return `${Math.round((value / 1024 / 1024) * 10) / 10} MB`;
}

type ProfileUiSummary = {
  name: string;
  description: string;
  type: string;
  values: Array<{ key: string; value: string }>;
  checks: string[];
};

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function numberFromRecord(record: Record<string, unknown>, key: string): number | undefined {
  const value = record[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function boolFromRecord(record: Record<string, unknown>, key: string): boolean {
  return record[key] === true;
}

function stringArrayFromRecord(record: Record<string, unknown>, key: string): string[] {
  const value = record[key];
  return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
}

function profileUiSummary(profile: ProfileView, locale: Locale = 'ru'): ProfileUiSummary {
  const config = asRecord(profile.config);
  const localized = profileLocaleText(profile, locale);
  const page = asRecord(config.page);
  const bleed = asRecord(config.bleed);
  const safeMargin = asRecord(config.safeMargin);
  const colors = asRecord(config.colors);
  const images = asRecord(config.images);
  const fonts = asRecord(config.fonts);
  const pdf = asRecord(config.pdf);
  const cutContour = asRecord(config.cutContour);
  const dieline = asRecord(config.dieline);
  const technicalLayers = asRecord(config.technicalLayers);

  const values: ProfileUiSummary['values'] = [];
  const checks: string[] = [];
  const width = numberFromRecord(page, 'widthMm');
  const height = numberFromRecord(page, 'heightMm');
  const bleedMm = numberFromRecord(bleed, 'requiredMm');
  const safeMm = numberFromRecord(safeMargin, 'requiredMm');
  const minDpi = numberFromRecord(images, 'minDpi');
  const tac = numberFromRecord(colors, 'maxTotalInkPercent');
  const maxSpots = numberFromRecord(colors, 'maxSpotColors');

  if (width && height) values.push({ key: 'format', value: `${width} x ${height} mm` });
  else if (boolFromRecord(page, 'allowAnySize')) values.push({ key: 'format', value: UI[locale].anySize });
  if (bleedMm !== undefined) values.push({ key: 'bleed', value: `${bleedMm} mm` });
  if (safeMm !== undefined) values.push({ key: 'safe', value: `${safeMm} mm` });
  if (minDpi !== undefined) values.push({ key: 'dpi', value: `${minDpi} DPI` });
  if (boolFromRecord(colors, 'forbidRgb')) values.push({ key: 'color', value: UI[locale].cmykOnly });
  if (tac !== undefined) values.push({ key: 'tac', value: `${tac}%` });
  if (maxSpots !== undefined) values.push({ key: 'spots', value: `${maxSpots}` });
  if (boolFromRecord(pdf, 'requirePdfX')) values.push({ key: 'pdfx', value: stringArrayFromRecord(pdf, 'allowedStandards').join(', ') || 'required' });

  if (boolFromRecord(fonts, 'mustBeEmbedded')) checks.push('fonts');
  if (boolFromRecord(colors, 'forbidRgb')) checks.push('rgb');
  if (bleedMm !== undefined) checks.push('bleed');
  if (safeMm !== undefined) checks.push('safe');
  if (minDpi !== undefined) checks.push('images');
  if (tac !== undefined) checks.push('tac');
  if (maxSpots !== undefined) checks.push('spots');
  if (boolFromRecord(cutContour, 'required')) checks.push('cut');
  if (stringArrayFromRecord(technicalLayers, 'required').length > 0 || stringArrayFromRecord(dieline, 'spotNames').length > 0) checks.push('dieline');

  return {
    name: localized.name,
    description: localized.description,
    type: typeof config.type === 'string' ? config.type.replaceAll('_', ' ') : UI[locale].printProfile,
    values,
    checks: [...new Set(checks)]
  };
}

function profileValueLabel(key: string, locale: Locale = 'ru'): string {
  const labels: Record<Locale, Record<string, string>> = {
    ru: { format: '\u0424\u043e\u0440\u043c\u0430\u0442',
    bleed: 'Bleed',
    safe: '\u041e\u0442\u0441\u0442\u0443\u043f',
    dpi: 'DPI',
    color: '\u0426\u0432\u0435\u0442',
    tac: 'TAC',
    spots: 'Spot colors',
    pdfx: 'PDF/X' },
    en: { format: 'Format', bleed: 'Bleed', safe: 'Safe margin', dpi: 'DPI', color: 'Color', tac: 'TAC', spots: 'Spot colors', pdfx: 'PDF/X' }
  };
  return labels[locale][key] ?? key;
}

function profileCheckLabel(key: string, locale: Locale = 'ru'): string {
  const labels: Record<Locale, Record<string, string>> = {
    ru: { fonts: '\u0428\u0440\u0438\u0444\u0442\u044b',
    rgb: 'RGB',
    bleed: 'Bleed',
    safe: '\u041e\u0442\u0441\u0442\u0443\u043f',
    images: 'DPI',
    tac: 'TAC',
    spots: 'Spot colors',
    cut: 'CutContour',
    dieline: 'Dieline' },
    en: { fonts: 'Fonts', rgb: 'RGB', bleed: 'Bleed', safe: 'Safe margin', images: 'DPI', tac: 'TAC', spots: 'Spot colors', cut: 'CutContour', dieline: 'Dieline' }
  };
  return labels[locale][key] ?? key;
}
export function layout(title: string, body: string, locale: Locale = 'ru', currentUrl = '/'): string {
  const t = UI[locale];
  const description = t.siteDescription;
  const socialTitle = t.socialTitle;
  const socialImageAlt = t.socialImageAlt;
  const ogLocale = locale === 'en' ? 'en_US' : 'ru_RU';
  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="application-name" content="pre-press.pro">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${SITE_URL}/">
  <link rel="image_src" href="${SITE_SOCIAL_IMAGE}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${ogLocale}">
  <meta property="og:url" content="${SITE_URL}/">
  <meta property="og:site_name" content="pre-press.pro">
  <meta property="og:title" content="${escapeHtml(socialTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${SITE_SOCIAL_IMAGE}">
  <meta property="og:image:secure_url" content="${SITE_SOCIAL_IMAGE}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(socialImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:domain" content="pre-press.pro">
  <meta name="twitter:url" content="${SITE_URL}/">
  <meta name="twitter:title" content="${escapeHtml(socialTitle)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${SITE_SOCIAL_IMAGE}">
  <meta name="twitter:image:alt" content="${escapeHtml(socialImageAlt)}">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
  <link rel="icon" type="image/png" sizes="24x24" href="/favicon-24x24.png">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png">
  <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">
  <link rel="icon" type="image/png" sizes="128x128" href="/favicon-128x128.png">
  <link rel="icon" type="image/png" sizes="196x196" href="/favicon-196x196.png">
  <link rel="icon" type="image/png" sizes="228x228" href="/favicon-228x228.png">
  <link rel="apple-touch-icon" sizes="57x57" href="/apple-touch-icon-57x57.png">
  <link rel="apple-touch-icon" sizes="60x60" href="/apple-touch-icon-60x60.png">
  <link rel="apple-touch-icon" sizes="72x72" href="/apple-touch-icon-72x72.png">
  <link rel="apple-touch-icon" sizes="76x76" href="/apple-touch-icon-76x76.png">
  <link rel="apple-touch-icon" sizes="114x114" href="/apple-touch-icon-114x114.png">
  <link rel="apple-touch-icon" sizes="120x120" href="/apple-touch-icon-120x120.png">
  <link rel="apple-touch-icon" sizes="144x144" href="/apple-touch-icon-144x144.png">
  <link rel="apple-touch-icon" sizes="152x152" href="/apple-touch-icon-152x152.png">
  <link rel="apple-touch-icon" sizes="167x167" href="/apple-touch-icon-167x167.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="mask-icon" href="/safari-pinned-tab.svg" color="#4F46E5">
  <meta name="msapplication-config" content="/browserconfig.xml">
  <meta name="msapplication-TileColor" content="#4F46E5">
  <meta name="theme-color" content="#4F46E5">
  <style>
    :root { --ink:#0f172a; --muted:#64748b; --line:#e2e8f0; --accent:#4f46e5; --accent-pressed:#4338ca; --violet:#8b5cf6; --cyan:#06b6d4; --ok:#10b981; --err:#dc2626; --bg:#071426; --paper:#fff; --soft:#f8fafc; --shadow:0 18px 52px rgba(15,23,42,.12); }
    * { box-sizing:border-box; }
    body { margin:0; color:var(--ink); background:radial-gradient(circle at 58% 8%, rgba(79,70,229,.34), transparent 34%), radial-gradient(circle at 72% 34%, rgba(16,185,129,.22), transparent 30%), var(--bg); font:15px/1.5 Inter, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Arial, sans-serif; }
    header { position:sticky; top:0; z-index:10; background:rgba(7,20,38,.78); color:#fff; border-bottom:1px solid rgba(255,255,255,.12); backdrop-filter:saturate(180%) blur(18px); }
    nav { max-width:1320px; margin:auto; padding:18px 28px; display:flex; justify-content:space-between; align-items:center; gap:18px; }
    .brand { display:flex; align-items:center; gap:10px; color:#fff; text-decoration:none; font-weight:800; letter-spacing:0; }
    .brand-mark { width:38px; height:38px; display:grid; place-items:center; }
    .brand-mark img { width:38px; height:38px; display:block; }
    .brand-pro { color:var(--ok); }
    nav a { color:rgba(255,255,255,.82); text-decoration:none; margin-left:10px; padding:7px 10px; border-radius:8px; font-size:14px; font-weight:650; }
    nav a:hover { background:rgba(255,255,255,.1); color:#fff; }
    .nav-links { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
    .language-switcher { display:inline-flex; align-items:center; gap:4px; margin-left:10px; padding:3px; border:1px solid rgba(255,255,255,.18); border-radius:999px; background:rgba(255,255,255,.08); }
    .language-switcher a { margin:0; padding:4px 8px; border-radius:999px; font-size:12px; font-weight:800; }
    .language-switcher a.active { background:#fff; color:var(--accent); }
    main { max-width:1320px; margin:0 auto; padding:24px 28px 42px; }
    section, .panel { background:var(--paper); border:1px solid rgba(226,232,240,.9); border-radius:8px; padding:22px; margin-bottom:18px; box-shadow:var(--shadow); }
    h1 { margin:0 0 18px; font-size:28px; line-height:1.15; letter-spacing:0; font-weight:700; }
    h2 { margin:0 0 14px; font-size:18px; letter-spacing:0; font-weight:700; }
    label { display:block; margin:14px 0 6px; font-size:13px; color:var(--muted); font-weight:650; }
    input, select, textarea { width:100%; padding:11px 12px; border:1px solid var(--line); border-radius:8px; background:var(--soft); color:var(--ink); font:inherit; outline:none; }
    input:focus, select:focus, textarea:focus { border-color:var(--accent); box-shadow:0 0 0 3px rgba(0,122,255,.16); background:#fff; }
    input[type="checkbox"] { width:auto; accent-color:var(--accent); }
    button, .button { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:40px; border:0; border-radius:8px; background:var(--accent); color:#fff; padding:10px 15px; text-decoration:none; cursor:pointer; font:inherit; font-weight:750; box-shadow:0 12px 24px rgba(79,70,229,.22); }
    button:hover, .button:hover { background:var(--accent-pressed); }
    button[disabled] { opacity:.65; cursor:wait; }
    .row { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
    .muted { color:var(--muted); }
    fieldset { border:1px solid var(--line); border-radius:8px; padding:16px; margin:16px 0; background:var(--soft); }
    legend { padding:0 8px; font-weight:700; color:var(--ink); }
    .field-head { display:flex; align-items:center; gap:8px; margin:14px 0 6px; }
    .field-head label { margin:0; }
    .help-button { width:22px; height:22px; min-height:22px; padding:0; border-radius:50%; border:1px solid var(--line); background:#fff; color:var(--muted); font-size:13px; font-weight:700; }
    .help-button:hover { background:#ececf0; color:var(--ink); }
    .hint { margin:6px 0 0; color:var(--muted); font-size:13px; }
    .check-row { display:flex; align-items:center; gap:8px; margin:14px 0 6px; }
    .check-row label { margin:0; color:var(--ink); font-size:15px; font-weight:500; }
    dialog { width:min(520px, calc(100vw - 32px)); border:0; border-radius:8px; padding:0; box-shadow:0 24px 72px rgba(0,0,0,.22); }
    dialog::backdrop { background:rgba(0,0,0,.28); }
    .modal-body { padding:22px; }
    .modal-body h2 { margin:0 0 10px; }
    .modal-body p { margin:0 0 14px; color:var(--muted); }
    .modal-body .actions { justify-content:flex-end; margin-top:18px; }
    table { width:100%; border-collapse:separate; border-spacing:0; overflow:hidden; border:1px solid var(--line); border-radius:8px; }
    th, td { border-bottom:1px solid var(--line); padding:10px 12px; text-align:left; vertical-align:top; }
    th { background:#f5f5f7; color:var(--muted); font-size:13px; font-weight:650; }
    tr:last-child td { border-bottom:0; }
    pre { overflow:auto; background:#f5f5f7; border:1px solid var(--line); border-radius:8px; padding:12px; }
    .progress-wrap { margin:20px 0; }
    .progress-label { display:flex; justify-content:space-between; gap:16px; margin-bottom:8px; color:var(--muted); }
    .progress { height:10px; background:#e8e8ed; border-radius:999px; overflow:hidden; }
    .progress-bar { height:100%; width:0; background:linear-gradient(90deg, #007aff, #34c759); border-radius:999px; transition:width .35s ease; }
    .steps { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin:18px 0; }
    .step { border:1px solid var(--line); border-radius:8px; padding:12px; color:var(--muted); background:var(--soft); }
    .step.active { border-color:var(--accent); color:var(--ink); background:#eef5ff; }
    .step.done { border-color:#b8e2c1; color:var(--ok); background:#f0fff4; }
    .step.failed { border-color:#ffc4ca; color:var(--err); background:#fff1f2; }
    .actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; }
    .status-pill { display:inline-flex; padding:4px 9px; border:1px solid var(--line); border-radius:999px; background:var(--soft); font-size:13px; font-weight:650; }
    .status-pill.done { color:var(--ok); border-color:#b8e2c1; background:#f0fff4; }
    .status-pill.failed { color:var(--err); border-color:#ffc4ca; background:#fff1f2; }
    .intro { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(360px,.95fr); gap:24px; align-items:center; padding:40px 42px 30px; min-height:520px; background:linear-gradient(135deg, rgba(255,255,255,.98), rgba(241,245,249,.98) 55%, rgba(238,242,255,.98)); border-color:rgba(255,255,255,.7); position:relative; overflow:hidden; }
    .intro::before { content:""; position:absolute; inset:auto -90px -150px auto; width:520px; height:520px; background:radial-gradient(circle, rgba(6,182,212,.2), transparent 64%); pointer-events:none; }
    .intro h1 { font-size:56px; max-width:760px; margin-bottom:14px; letter-spacing:0; }
    .lead { font-size:18px; color:#475569; max-width:610px; margin:0 0 18px; }
    .eyebrow { display:inline-flex; align-items:center; gap:7px; margin-bottom:16px; padding:5px 11px; border-radius:999px; background:#eef2ff; color:var(--accent); font-size:12px; line-height:1; font-weight:800; text-transform:uppercase; letter-spacing:0; }
    .gradient-text { color:var(--accent); }
    .value-list { display:grid; gap:10px; margin:18px 0 0; padding:0; list-style:none; }
    .value-list li { display:flex; gap:10px; align-items:flex-start; }
    .mark { display:inline-grid; place-items:center; flex:0 0 24px; width:24px; height:24px; border-radius:50%; background:#eaf5ee; color:var(--ok); font-weight:750; }
    .signal-panel { background:#111827; color:#fff; border-radius:8px; padding:18px; display:grid; gap:12px; align-content:start; }
    .signal-panel h2 { color:#fff; margin-bottom:2px; }
    .signal-panel p { margin:0; color:#d1d5db; }
    .signal-row { display:flex; justify-content:space-between; gap:12px; padding:10px 0; border-bottom:1px solid rgba(255,255,255,.14); }
    .signal-row:last-child { border-bottom:0; }
    .signal-label { color:#d1d5db; }
    .signal-value { font-weight:750; text-align:right; }
    .band { background:transparent; border:0; box-shadow:none; padding:0; }
    .feature-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; }
    .feature { background:var(--paper); border:1px solid rgba(0,0,0,.08); border-radius:8px; padding:18px; box-shadow:var(--shadow); }
    .feature strong { display:block; margin-bottom:6px; font-size:16px; }
    .feature p { margin:0; color:var(--muted); }
    .workflow { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; counter-reset:workflow; }
    .workflow-step { background:var(--soft); border:1px solid var(--line); border-radius:8px; padding:14px; counter-increment:workflow; }
    .workflow-step::before { content:counter(workflow); display:inline-grid; place-items:center; width:26px; height:26px; margin-bottom:10px; border-radius:50%; background:var(--accent); color:#fff; font-weight:750; }
    .workflow-step strong { display:block; margin-bottom:4px; }
    .upload-panel { border-color:rgba(0,122,255,.22); }
    .upload-panel h2 { font-size:22px; }
    .hero-actions { display:flex; flex-wrap:wrap; gap:12px; margin:18px 0 14px; }
    .button.secondary { background:#fff; color:var(--ink); border:1px solid #cbd5e1; box-shadow:none; }
    .trust-row { display:flex; flex-wrap:wrap; gap:18px; color:#64748b; font-size:13px; font-weight:650; }
    .trust-row span { display:inline-flex; align-items:center; gap:7px; }
    .hero-stack { position:relative; display:grid; gap:14px; }
    .upload-card { background:#fff; border:1px solid rgba(226,232,240,.92); border-radius:8px; padding:22px; box-shadow:0 22px 60px rgba(15,23,42,.14); }
    .upload-card h2 { font-size:22px; margin-bottom:8px; }
    .upload-card p { margin:0 0 14px; }
    .retention-control { display:grid; gap:8px; margin-top:14px; }
    .retention-head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .retention-head label { margin:0; }
    .retention-value { display:inline-flex; align-items:center; min-height:28px; padding:4px 9px; border:1px solid #c7d2fe; border-radius:999px; background:#eef2ff; color:var(--accent); font-size:13px; font-weight:800; white-space:nowrap; }
    .retention-range { width:100%; padding:0; border:0; background:transparent; accent-color:var(--accent); }
    .retention-scale { display:flex; justify-content:space-between; color:var(--muted); font-size:12px; font-weight:650; }
    .workbench { grid-template-columns:minmax(320px,.82fr) minmax(440px,1.18fr); align-items:start; min-height:auto; padding:28px; background:#f8fafc; }
    .workbench::before { display:none; }
    .workbench h1 { max-width:620px; font-size:38px; }
    .workbench .lead { font-size:16px; max-width:560px; }
    .workbench-list { display:grid; gap:10px; margin:18px 0 0; padding:0; list-style:none; }
    .workbench-list li { display:grid; grid-template-columns:24px 1fr; gap:10px; align-items:start; color:#334155; }
    .workbench-list span { display:grid; place-items:center; width:24px; height:24px; border-radius:50%; background:#dcfce7; color:#166534; font-weight:800; }
    .drop-zone { display:grid; place-items:center; gap:8px; min-height:150px; margin:14px 0; padding:18px; border:1.5px dashed #a5b4fc; border-radius:8px; background:#f8fafc; text-align:center; cursor:pointer; transition:border-color .15s ease, background .15s ease; }
    .drop-zone:hover, .drop-zone.dragover { border-color:var(--accent); background:#eef2ff; }
    .drop-zone strong { font-size:16px; }
    .drop-zone span { color:var(--muted); }
    .drop-zone-icon { display:grid; place-items:center; width:46px; height:46px; border-radius:8px; background:#eef2ff; color:var(--accent); font-weight:900; }
    .file-input-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); clip-path:inset(50%); white-space:nowrap; }
    .file-name { display:inline-flex; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding:5px 9px; border:1px solid var(--line); border-radius:999px; background:#fff; font-size:13px; }
    .profile-summary { border:1px solid var(--line); border-radius:8px; padding:14px; margin:14px 0; background:#fff; }
    .profile-summary-head { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; margin-bottom:10px; }
    .profile-summary h3 { margin:0 0 4px; font-size:16px; }
    .profile-type { color:var(--muted); font-size:13px; }
    .profile-summary-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; }
    .summary-item { border:1px solid var(--line); border-radius:8px; padding:9px; background:var(--soft); }
    .summary-item span { display:block; color:var(--muted); font-size:12px; font-weight:700; }
    .summary-item strong { display:block; margin-top:2px; font-size:14px; }
    .summary-checks { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
    .summary-checks span { display:inline-flex; padding:4px 8px; border-radius:999px; background:#eef2ff; color:var(--accent); font-size:12px; font-weight:800; }
    .profile-guide { background:#fff; border:1px solid var(--line); border-radius:8px; padding:16px; margin:16px 0; }
    .profile-guide-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
    .profile-guide article { border:1px solid var(--line); border-radius:8px; padding:12px; background:var(--soft); }
    .profile-guide strong { display:block; margin-bottom:5px; }
    .profile-guide p { margin:0; color:var(--muted); font-size:13px; }
    .profile-presets { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin:16px 0; }
    .preset-button { display:block; width:100%; text-align:left; min-height:88px; padding:12px; border:1px solid var(--line); border-radius:8px; background:#fff; color:var(--ink); box-shadow:none; }
    .preset-button strong { display:block; margin-bottom:4px; font-size:14px; }
    .preset-button span { display:block; color:var(--muted); font-size:12px; line-height:1.35; }
    .preset-button:hover { border-color:var(--accent); background:#f8fafc; }
    .field-note { margin:0 0 12px; color:var(--muted); font-size:13px; }
    .profile-list-toolbar { display:grid; grid-template-columns:1fr auto; gap:12px; align-items:end; margin:16px 0; }
    .profile-list-toolbar label { margin:0 0 6px; }
    .profile-filter-buttons { display:flex; flex-wrap:wrap; gap:6px; }
    .profile-filter-button { min-height:38px; border:1px solid var(--line); border-radius:8px; background:#fff; color:var(--ink); padding:8px 11px; box-shadow:none; font-size:13px; }
    .profile-filter-button.active { background:var(--accent); border-color:var(--accent); color:#fff; }
    .profile-values { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
    .profile-values span { display:inline-flex; padding:4px 8px; border:1px solid var(--line); border-radius:999px; background:var(--soft); font-size:12px; font-weight:700; }
    .profile-actions { display:flex; flex-wrap:wrap; gap:6px; }
    .profile-actions .button { min-height:34px; padding:7px 10px; font-size:13px; box-shadow:none; }
    .profile-actions .secondary { background:#fff; color:var(--ink); border:1px solid var(--line); }
    .profile-detail-head { display:flex; justify-content:space-between; gap:16px; align-items:flex-start; margin-bottom:16px; }
    .profile-detail-meta { display:flex; flex-wrap:wrap; gap:8px; margin:10px 0 0; }
    .profile-detail-meta span { display:inline-flex; padding:5px 9px; border:1px solid var(--line); border-radius:999px; background:var(--soft); color:var(--muted); font-size:12px; font-weight:750; }
    .profile-detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin:16px 0; }
    .profile-detail-card { border:1px solid var(--line); border-radius:8px; padding:14px; background:var(--soft); }
    .profile-detail-card h2 { margin-bottom:10px; }
    .profile-detail-values { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; }
    .profile-detail-values .summary-item { background:#fff; }
    .profile-check-list { display:flex; flex-wrap:wrap; gap:8px; margin:0; padding:0; list-style:none; }
    .profile-check-list li { padding:6px 9px; border:1px solid var(--line); border-radius:999px; background:#fff; font-size:13px; font-weight:750; }
    .table-empty[hidden] { display:none; }
    .drop-icon, .feature-icon, .workflow-icon { width:42px; height:42px; border-radius:8px; display:grid; place-items:center; color:var(--accent); background:#eef2ff; }
    .brand-preview { display:flex; align-items:center; min-height:0; padding:0; background:transparent; border:0; border-radius:0; overflow:visible; }
    .brand-preview img { width:100%; height:300px; display:block; object-fit:contain; filter:saturate(1.08); }
    .checks-title { margin:30px 0 14px; color:#fff; }
    .feature-grid { grid-template-columns:repeat(6,1fr); }
    .feature { padding:18px; min-height:154px; }
    .feature-icon { margin-bottom:16px; }
    .workflow-band { background:rgba(2,10,25,.62); color:#fff; border-color:rgba(255,255,255,.14); box-shadow:none; }
    .workflow-band h2, .workflow-band strong { color:#fff; }
    .workflow-band .muted { color:#cbd5e1; }
    .workflow-step { background:transparent; border-color:rgba(255,255,255,.18); color:#fff; }
    .workflow-step::before { display:none; }
    .upload-panel { border-color:rgba(79,70,229,.22); }
    @media (max-width:1100px) { .intro { grid-template-columns:1fr; min-height:auto; padding:32px 24px 26px; } .feature-grid { grid-template-columns:repeat(3,1fr); } .intro h1 { font-size:44px; } .brand-preview img { height:220px; } .profile-guide-grid { grid-template-columns:1fr 1fr; } .profile-presets { grid-template-columns:1fr 1fr; } }
    @media (max-width:900px) { .workflow { grid-template-columns:1fr 1fr; } }
    @media (max-width:720px) { main { padding:12px; } .row, .steps, .workflow, .feature-grid, .profile-summary-grid, .profile-guide-grid, .profile-list-toolbar, .profile-presets, .profile-detail-grid, .profile-detail-values { grid-template-columns:1fr; } .profile-detail-head { display:block; } nav { align-items:flex-start; flex-direction:column; padding:14px 16px; } nav a { margin-left:0; margin-right:6px; } .intro { padding:22px 16px; gap:20px; } .intro h1 { font-size:32px; } .lead { font-size:16px; } .hero-actions .button { width:100%; } .brand-preview, .checks-title, .band, .workflow-band { display:none; } .upload-card { padding:18px; } }
  </style>
</head>
<body>
  <header><nav><a class="brand" href="/?lang=${locale}"><span class="brand-mark" aria-hidden="true"><img src="/logo-symbol.svg" alt=""></span><span>pre-press<span class="brand-pro">.pro</span></span></a><div class="nav-links"><a href="/?lang=${locale}">${escapeHtml(t.navUpload)}</a><a href="/profiles?lang=${locale}">${escapeHtml(t.navProfiles)}</a><a href="/logs?lang=${locale}">${escapeHtml(t.navLogs)}</a><span class="language-switcher" aria-label="${escapeHtml(t.language)}"><a class="${locale === 'ru' ? 'active' : ''}" href="${escapeHtml(languageSwitcherUrl(currentUrl, 'ru'))}">RU</a><a class="${locale === 'en' ? 'active' : ''}" href="${escapeHtml(languageSwitcherUrl(currentUrl, 'en'))}">EN</a></span></div></nav></header>
  <main>${body}</main>
</body>
</html>`;
}

export function uploadPage(profiles: ProfileView[], locale: Locale = 'ru', currentUrl = '/'): string {
  const t = UI[locale];
  const uploadText =
    locale === 'en'
      ? {
          pageTitle: 'PDF preflight for print',
          heroTitleStart: 'Automatic',
          heroTitleAccent: 'preflight checks',
          heroTitleEnd: 'before print',
          lead:
            'Check more than 150 layout parameters in seconds. Errors, warnings, and recommendations are collected into a clear report for prepress, managers, and clients.',
          uploadFile: 'Upload file',
          configureProfiles: 'Configure profiles',
          noInstall: 'No installation',
          confidential: 'Confidential',
          cardTitle: 'Upload artwork',
          cardHelp: 'Choose a PDF and a check profile. The result appears after the file is analyzed.',
          dropTitle: 'Drop PDF here',
          dropHelp: 'or choose a file from your computer',
          noFile: 'No file selected',
          profileLabel: 'Print profile',
          summaryName: 'Check profile',
          summaryType: 'Choose a profile',
          summaryDescription: 'Key profile parameters will appear here.',
          retentionLabel: 'Report access period',
          retentionDays: 'days',
          retentionHint: 'The unique report link will work only for the selected period.',
          submit: 'Start check',
          submitting: 'Uploading PDF...',
          checksTitle: 'What we check',
          features: [
            ['C', 'Color and profile', 'CMYK, RGB, Pantone, ICC profiles.'],
            ['Aa', 'Text and fonts', 'Fonts, sizes, reversed text, overprint.'],
            ['□', 'Bleed and margins', 'Bleed, trim, safe zone, artwork size.'],
            ['▧', 'Images', 'Resolution, color models, compression.'],
            ['≡', 'Technical parameters', 'Lines, barcodes, variable data.'],
            ['✓', 'Final check', 'All key parameters for clean print production.']
          ],
          workflowTitle: 'How the check works',
          workflow: [
            ['Upload file', 'Drag a file here or choose it from your computer.'],
            ['AI checks artwork', 'The system analyzes more than 150 parameters.'],
            ['Get the result', 'Errors, warnings, and recommendations.'],
            ['Share the report', 'HTML/JSON report with descriptions and examples.']
          ],
          fallbackDescription: 'No description provided.',
          customChecks: 'Custom checks'
        }
      : {
          pageTitle: 'Проверка PDF для печати',
          heroTitleStart: 'Автоматическая',
          heroTitleAccent: 'проверка макетов',
          heroTitleEnd: 'перед печатью',
          lead:
            'Проверяем более 150 параметров макета за секунды. Ошибки, предупреждения и рекомендации собраны в понятный отчет для препресса, менеджера и клиента.',
          uploadFile: 'Загрузить файл',
          configureProfiles: 'Настроить профили',
          noInstall: 'Без установки',
          confidential: 'Конфиденциально',
          cardTitle: 'Загрузить макет',
          cardHelp: 'Выберите PDF и профиль проверки. Результат появится только после анализа файла.',
          dropTitle: 'Перетащите PDF сюда',
          dropHelp: 'или выберите файл на компьютере',
          noFile: 'Файл не выбран',
          profileLabel: 'Профиль типографии',
          summaryName: 'Профиль проверки',
          summaryType: 'Выберите профиль',
          summaryDescription: 'Ключевые параметры профиля появятся здесь.',
          retentionLabel: 'Срок доступа к отчету',
          retentionDays: 'дней',
          retentionHint: 'Уникальная ссылка на отчет будет работать только выбранный срок.',
          submit: 'Запустить проверку',
          submitting: 'Загружаем PDF...',
          checksTitle: 'Что мы проверяем',
          features: [
            ['C', 'Цвет и профиль', 'CMYK, RGB, Pantone, профили ICC.'],
            ['Aa', 'Текст и шрифты', 'Шрифты, кегли, выворотка, оверпринт.'],
            ['□', 'Вылеты и поля', 'Bleed, trim, safe zone, размер макета.'],
            ['▧', 'Изображения', 'Разрешение, цветовые модели, сжатие.'],
            ['≡', 'Технические параметры', 'Линии, штрихкоды, переменные данные.'],
            ['✓', 'Финальная проверка', 'Все параметры для безупречной печати.']
          ],
          workflowTitle: 'Как проходит проверка',
          workflow: [
            ['Загрузите файл', 'Просто перетащите файл или выберите на компьютере.'],
            ['AI проверит макет', 'Система анализирует более 150 параметров.'],
            ['Получите результат', 'Ошибки, предупреждения и рекомендации.'],
            ['Поделитесь отчетом', 'Отчет в HTML/JSON с описанием и примерами.']
          ],
          fallbackDescription: 'Описание не задано.',
          customChecks: 'Custom checks'
        };
  const visibleProfiles = profiles.filter((profile) => profileLocaleText(profile, locale).hasLocale || !asRecord(profile.config).locales);
  const options = visibleProfiles
    .map((profile) => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profileLocaleText(profile, locale).name)}</option>`)
    .join('');
  const profileData = Object.fromEntries(visibleProfiles.map((profile) => [profile.id, profileUiSummary(profile, locale)]));

  return layout(
    uploadText.pageTitle,
    `<section class="intro workbench">
      <div>
        <span class="eyebrow">AI-preflight</span>
        <h1>${escapeHtml(uploadText.heroTitleStart)} <span class="gradient-text">${escapeHtml(uploadText.heroTitleAccent)}</span> ${escapeHtml(uploadText.heroTitleEnd)}</h1>
        <p class="lead">${escapeHtml(uploadText.lead)}</p>
        <div class="hero-actions">
          <a class="button" href="#upload">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 16V4m0 0 4 4m-4-4-4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            ${escapeHtml(uploadText.uploadFile)}
          </a>
          <a class="button secondary" href="/profiles?lang=${locale}">${escapeHtml(uploadText.configureProfiles)}</a>
        </div>
        <div class="trust-row">
          <span>PDF, AI, PSD, INDD</span>
          <span>${escapeHtml(uploadText.noInstall)}</span>
          <span>${escapeHtml(uploadText.confidential)}</span>
        </div>
      </div>
      <div class="hero-stack">
        <div class="brand-preview">
          <img src="/assets/brand-logo.png" alt="pre-press.pro">
        </div>
        <section class="upload-card" id="upload">
          <h2>${escapeHtml(uploadText.cardTitle)}</h2>
          <p class="muted">${escapeHtml(uploadText.cardHelp)}</p>
          <form id="upload-form" action="/jobs" method="post" enctype="multipart/form-data">
            <input type="hidden" name="language" value="${locale}">
            <label class="drop-zone" for="file" data-drop-zone>
              <span class="drop-zone-icon" aria-hidden="true">PDF</span>
              <strong>${escapeHtml(uploadText.dropTitle)}</strong>
              <span>${escapeHtml(uploadText.dropHelp)}</span>
              <span class="file-name" id="selectedFileName">${escapeHtml(uploadText.noFile)}</span>
            </label>
            <input class="file-input-hidden" id="file" name="file" type="file" accept="application/pdf,.pdf" required>
            <label for="profileId">${escapeHtml(uploadText.profileLabel)}</label>
            <select id="profileId" name="profileId" required>${options}</select>
            <aside class="profile-summary" id="profileSummary" aria-live="polite">
              <div class="profile-summary-head">
                <div>
                  <h3 id="profileSummaryName">${escapeHtml(uploadText.summaryName)}</h3>
                  <div class="profile-type" id="profileSummaryType">${escapeHtml(uploadText.summaryType)}</div>
                </div>
              </div>
              <p class="muted" id="profileSummaryDescription">${escapeHtml(uploadText.summaryDescription)}</p>
              <div class="profile-summary-grid" id="profileSummaryValues"></div>
              <div class="summary-checks" id="profileSummaryChecks"></div>
            </aside>
            <div class="retention-control">
              <div class="retention-head">
                <label for="reportRetentionDays">${escapeHtml(uploadText.retentionLabel)}</label>
                <span class="retention-value" id="reportRetentionDaysValue">3 ${escapeHtml(locale === 'en' ? uploadText.retentionDays : 'суток')}</span>
              </div>
              <input class="retention-range" id="reportRetentionDays" name="reportRetentionDays" type="range" min="1" max="7" step="1" value="3" required>
              <div class="retention-scale" aria-hidden="true"><span>1</span><span>3</span><span>5</span><span>7 ${escapeHtml(uploadText.retentionDays)}</span></div>
            </div>
            <p class="hint">${escapeHtml(uploadText.retentionHint)}</p>
            <p><button id="upload-button" type="submit">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 16V4m0 0 4 4m-4-4-4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              ${escapeHtml(uploadText.submit)}
            </button></p>
          </form>
        </section>
      </div>
    </section>

    <h2 class="checks-title">${escapeHtml(uploadText.checksTitle)}</h2>
    <section class="band">
      <div class="feature-grid">
        ${uploadText.features
          .map(
            ([icon, title, description]) => `<article class="feature">
          <span class="feature-icon" aria-hidden="true">${escapeHtml(icon)}</span>
          <strong>${escapeHtml(title)}</strong>
          <p>${escapeHtml(description)}</p>
        </article>`
          )
          .join('')}
      </div>
    </section>

    <section class="workflow-band">
      <h2>${escapeHtml(uploadText.workflowTitle)}</h2>
      <div class="workflow">
        ${uploadText.workflow
          .map(
            ([title, description], index) =>
              `<div class="workflow-step"><span class="workflow-icon" aria-hidden="true">${index + 1}</span><strong>${escapeHtml(title)}</strong><span class="muted">${escapeHtml(description)}</span></div>`
          )
          .join('')}
      </div>
    </section>

    <script type="application/json" id="profile-data">${jsonForScript(profileData)}</script>
    <script>
      const form = document.getElementById('upload-form');
      const button = document.getElementById('upload-button');
      const fileInput = document.getElementById('file');
      const dropZone = document.querySelector('[data-drop-zone]');
      const selectedFileName = document.getElementById('selectedFileName');
      const profileSelect = document.getElementById('profileId');
      const profileSummaryName = document.getElementById('profileSummaryName');
      const profileSummaryType = document.getElementById('profileSummaryType');
      const profileSummaryDescription = document.getElementById('profileSummaryDescription');
      const profileSummaryValues = document.getElementById('profileSummaryValues');
      const profileSummaryChecks = document.getElementById('profileSummaryChecks');
      const profileData = JSON.parse(document.getElementById('profile-data')?.textContent || '{}');
      const summaryLabels = ${jsonForScript({
        format: locale === 'en' ? 'Format' : 'Формат',
        bleed: 'Bleed',
        safe: locale === 'en' ? 'Safe margin' : 'Отступ',
        dpi: 'DPI',
        color: locale === 'en' ? 'Color' : 'Цвет',
        tac: 'TAC',
        spots: 'Spot colors',
        pdfx: 'PDF/X'
      })};
      const checkLabels = ${jsonForScript({
        fonts: locale === 'en' ? 'Fonts' : 'Шрифты',
        rgb: 'RGB',
        bleed: 'Bleed',
        safe: locale === 'en' ? 'Safe margin' : 'Отступ',
        images: 'DPI',
        tac: 'TAC',
        spots: 'Spot colors',
        cut: 'CutContour',
        dieline: 'Dieline'
      })};
      const uploadUi = ${jsonForScript({
        noFile: uploadText.noFile,
        profileFallback: locale === 'en' ? 'Profile' : 'Профиль',
        fallbackDescription: uploadText.fallbackDescription,
        customChecks: uploadText.customChecks,
        submitting: uploadText.submitting,
        dayOne: locale === 'en' ? '1 day' : '1 сутки',
        dayManySuffix: locale === 'en' ? ' days' : ' суток'
      })};
      function formatUploadBytes(value) {
        if (!value) return '';
        if (value < 1024 * 1024) return Math.max(1, Math.round(value / 1024)) + ' KB';
        return (Math.round((value / 1024 / 1024) * 10) / 10) + ' MB';
      }
      function updateSelectedFile() {
        const file = fileInput?.files?.[0];
        if (selectedFileName) selectedFileName.textContent = file ? file.name + ' - ' + formatUploadBytes(file.size) : uploadUi.noFile;
      }
      function renderProfileSummary() {
        const summary = profileData[profileSelect?.value || ''];
        if (!summary) return;
        if (profileSummaryName) profileSummaryName.textContent = summary.name || uploadUi.profileFallback;
        if (profileSummaryType) profileSummaryType.textContent = summary.type || 'print profile';
        if (profileSummaryDescription) profileSummaryDescription.textContent = summary.description || uploadUi.fallbackDescription;
        if (profileSummaryValues) profileSummaryValues.innerHTML = (summary.values || []).map((item) => '<div class="summary-item"><span>' + (summaryLabels[item.key] || item.key) + '</span><strong>' + item.value + '</strong></div>').join('') || '<div class="summary-item"><span>Info</span><strong>' + uploadUi.customChecks + '</strong></div>';
        if (profileSummaryChecks) profileSummaryChecks.innerHTML = (summary.checks || []).map((key) => '<span>' + (checkLabels[key] || key) + '</span>').join('');
      }
      fileInput?.addEventListener('change', updateSelectedFile);
      dropZone?.addEventListener('dragover', (event) => { event.preventDefault(); dropZone.classList.add('dragover'); });
      dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
      dropZone?.addEventListener('drop', (event) => {
        event.preventDefault();
        dropZone.classList.remove('dragover');
        if (fileInput && event.dataTransfer?.files?.length) {
          fileInput.files = event.dataTransfer.files;
          updateSelectedFile();
        }
      });
      profileSelect?.addEventListener('change', renderProfileSummary);
      updateSelectedFile();
      renderProfileSummary();
      const retentionInput = document.getElementById('reportRetentionDays');
      const retentionValue = document.getElementById('reportRetentionDaysValue');
      function retentionLabel(value) {
        return Number(value) === 1 ? uploadUi.dayOne : value + uploadUi.dayManySuffix;
      }
      function updateRetentionLabel() {
        if (retentionInput && retentionValue) retentionValue.textContent = retentionLabel(retentionInput.value);
      }
      retentionInput?.addEventListener('input', updateRetentionLabel);
      updateRetentionLabel();
      form?.addEventListener('submit', () => {
        if (button) {
          button.disabled = true;
          button.textContent = uploadUi.submitting;
        }
      });
    </script>`,
    locale,
    currentUrl
  );
}

export function profilesPage(profiles: ProfileView[], locale: Locale = 'ru', currentUrl = '/'): string {
  const t = UI[locale];
  const importText =
    locale === 'en'
      ? {
          title: 'Import profile from JSON',
          help:
            'Import a profile previously downloaded from Prepress Checker. If the id is already taken, a new profile with a dated slug will be created.',
          file: 'JSON file',
          submit: 'Upload'
        }
      : {
          title: 'Загрузить профиль из JSON',
          help:
            'Импортируйте профиль, ранее скачанный из Prepress Checker. Если id уже занят, будет создан профиль с новым slug.',
          file: 'JSON файл',
          submit: 'Загрузить'
        };
  const rows = profiles
    .map((profile) => {
      const localized = profileLocaleText(profile, locale);
      const summary = profileUiSummary(profile, locale);
      const kind = profile.isBuiltin ? 'builtin' : 'custom';
      const config = asRecord(profile.config);
      const locales = asRecord(config.locales);
      const languages = ['ru', 'en'].filter((key) => asRecord(locales[key]).name || asRecord(locales[key]).description).join(',');
      const searchText = [localized.name, localized.description, summary.type, ...summary.values.map((item) => `${item.key} ${item.value}`), ...summary.checks].join(' ').toLowerCase();
      const values = summary.values.slice(0, 6).map((item) => `<span>${escapeHtml(profileValueLabel(item.key, locale))}: ${escapeHtml(item.value)}</span>`).join('');
      const checks = summary.checks.slice(0, 6).map((item) => `<span>${escapeHtml(profileCheckLabel(item, locale))}</span>`).join('');
      return `<tr data-profile-row data-profile-kind="${escapeHtml(kind)}" data-profile-languages="${escapeHtml(languages)}" data-profile-search="${escapeHtml(searchText)}">
        <td>
          <a href="/profiles/${escapeHtml(profile.id)}?lang=${locale}"><strong>${escapeHtml(localized.name)}</strong></a>
          <div class="muted">${escapeHtml(summary.type)}</div>
          <div class="profile-values">${values || checks || `<span>custom</span>`}</div>
        </td>
        <td>${escapeHtml(profile.isBuiltin ? t.standardProfile : t.customProfile)}</td>
        <td>${escapeHtml(localized.description || summary.description || '')}</td>
        <td><div class="profile-actions"><a class="button" href="/profiles/${escapeHtml(profile.id)}?lang=${locale}">${escapeHtml(t.open)}</a><a class="button secondary" href="/profiles/${escapeHtml(profile.id)}/json">JSON</a></div></td>
      </tr>`;
    })
    .join('');

  return layout(
    '\u041f\u0440\u043e\u0444\u0438\u043b\u0438',
    `<section>
      <h1>${escapeHtml(t.profilesTitle)}</h1>
      <div class="actions"><a class="button" href="/profiles/new?lang=${locale}">${locale === 'en' ? 'Add profile' : '&#1044;&#1086;&#1073;&#1072;&#1074;&#1080;&#1090;&#1100; &#1087;&#1088;&#1086;&#1092;&#1080;&#1083;&#1100;'}</a></div>
      <div class="profile-list-toolbar">
        <div>
          <label for="profile-search">${escapeHtml(t.searchProfiles)}</label>
          <input id="profile-search" data-profile-search-input type="search" placeholder="Digital, flexo, A5, DPI, TAC">
        </div>
        <div class="profile-filter-buttons" aria-label="Profile filters">
          <button class="profile-filter-button active" type="button" data-profile-filter="all">${escapeHtml(t.all)}</button>
          <button class="profile-filter-button" type="button" data-profile-filter="builtin">${escapeHtml(t.builtin)}</button>
          <button class="profile-filter-button" type="button" data-profile-filter="custom">${escapeHtml(t.custom)}</button>
        </div>
        <div class="profile-filter-buttons" aria-label="Profile language filters">
          <button class="profile-filter-button active" type="button" data-profile-language-filter="current">${escapeHtml(t.currentLanguage)}</button>
          <button class="profile-filter-button" type="button" data-profile-language-filter="ru">${escapeHtml(t.russian)}</button>
          <button class="profile-filter-button" type="button" data-profile-language-filter="en">${escapeHtml(t.english)}</button>
          <button class="profile-filter-button" type="button" data-profile-language-filter="all">${escapeHtml(t.allLanguages)}</button>
        </div>
      </div>
      <table><thead><tr><th>${escapeHtml(t.profile)}</th><th>${escapeHtml(t.type)}</th><th>${escapeHtml(t.description)}</th><th>${escapeHtml(t.actions)}</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted table-empty" data-profile-empty hidden>${escapeHtml(t.nothingFound)}</p>
    </section>
    <section>
      <h2>${escapeHtml(importText.title)}</h2>
      <p class="muted">${escapeHtml(importText.help)}</p>
      <form action="/profiles/import?lang=${locale}" method="post" enctype="multipart/form-data">
        <label for="profile-json-file">${escapeHtml(importText.file)}</label>
        <input id="profile-json-file" name="file" type="file" accept="application/json,.json" required>
        <p><button type="submit">${escapeHtml(importText.submit)}</button></p>
      </form>
    </section>
    <script>
      const profileSearchInput = document.querySelector('[data-profile-search-input]');
      const profileRows = [...document.querySelectorAll('[data-profile-row]')];
      const profileEmpty = document.querySelector('[data-profile-empty]');
      let activeProfileFilter = 'all';
      let activeProfileLanguageFilter = 'current';
      const currentProfileLocale = '${locale}';
      function applyProfileFilters() {
        const query = (profileSearchInput?.value || '').trim().toLowerCase();
        let visible = 0;
        profileRows.forEach((row) => {
          const kindOk = activeProfileFilter === 'all' || row.dataset.profileKind === activeProfileFilter;
          const languages = (row.dataset.profileLanguages || '').split(',').filter(Boolean);
          const languageOk = activeProfileLanguageFilter === 'all' || languages.length === 0 || languages.includes(activeProfileLanguageFilter === 'current' ? currentProfileLocale : activeProfileLanguageFilter);
          const queryOk = !query || (row.dataset.profileSearch || '').includes(query);
          const show = kindOk && languageOk && queryOk;
          row.hidden = !show;
          if (show) visible += 1;
        });
        if (profileEmpty) profileEmpty.hidden = visible > 0;
      }
      document.querySelectorAll('[data-profile-filter]').forEach((button) => {
        button.addEventListener('click', () => {
          activeProfileFilter = button.dataset.profileFilter || 'all';
          document.querySelectorAll('[data-profile-filter]').forEach((item) => item.classList.toggle('active', item === button));
          applyProfileFilters();
        });
      });
      document.querySelectorAll('[data-profile-language-filter]').forEach((button) => {
        button.addEventListener('click', () => {
          activeProfileLanguageFilter = button.dataset.profileLanguageFilter || 'current';
          document.querySelectorAll('[data-profile-language-filter]').forEach((item) => item.classList.toggle('active', item === button));
          applyProfileFilters();
        });
      });
      profileSearchInput?.addEventListener('input', applyProfileFilters);
      applyProfileFilters();
    </script>`,
    locale,
    currentUrl
  );
}
export function processingLogsPage(logs: ProcessingLogView[], locale: Locale = 'ru', currentUrl = '/logs'): string {
  const logText =
    locale === 'en'
      ? {
          title: 'Processing logs',
          heading: 'File processing logs',
          help:
            'This page is protected by authorization. It shows recent uploads, browser fingerprint, file size, report/job link, and final status.',
          started: 'Started',
          updated: 'Updated',
          status: 'Status',
          file: 'File',
          size: 'Size',
          link: 'Link',
          error: 'Error',
          empty: 'No logs yet.'
        }
      : {
          title: 'Логи обработки',
          heading: 'Логи обработки файлов',
          help:
            'Страница закрыта авторизацией. Здесь показаны последние загрузки, browser fingerprint, размер файла, ссылка на отчет/job и итоговый статус.',
          started: 'Начало',
          updated: 'Обновлено',
          status: 'Статус',
          file: 'Файл',
          size: 'Размер',
          link: 'Ссылка',
          error: 'Ошибка',
          empty: 'Логов пока нет.'
        };
  const logRows = logs
    .map(
      (log) => `<tr>
        <td>${escapeHtml(new Date(log.createdAt).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU'))}</td>
        <td>${escapeHtml(new Date(log.updatedAt).toLocaleString(locale === 'en' ? 'en-US' : 'ru-RU'))}</td>
        <td><span class="status-pill ${escapeHtml(log.status)}">${escapeHtml(log.status)}</span></td>
        <td>${escapeHtml(log.fileName ?? 'PDF')}</td>
        <td>${escapeHtml(formatBytes(log.fileSizeBytes))}</td>
        <td><code>${escapeHtml(log.browserFingerprint)}</code><br><span class="muted">${escapeHtml(log.ip ?? '')}</span></td>
        <td>${log.link ? `<a href="${escapeHtml(log.link)}">${escapeHtml(log.link)}</a>` : ''}</td>
        <td>${escapeHtml(log.error ?? '')}</td>
      </tr>`
    )
    .join('');
  return layout(
    logText.title,
    `<section>
      <h1>${escapeHtml(logText.heading)}</h1>
      <p class="muted">${escapeHtml(logText.help)}</p>
      <table>
        <thead><tr><th>${escapeHtml(logText.started)}</th><th>${escapeHtml(logText.updated)}</th><th>${escapeHtml(logText.status)}</th><th>${escapeHtml(logText.file)}</th><th>${escapeHtml(logText.size)}</th><th>Fingerprint</th><th>${escapeHtml(logText.link)}</th><th>${escapeHtml(logText.error)}</th></tr></thead>
        <tbody>${logRows || `<tr><td colspan="8">${escapeHtml(logText.empty)}</td></tr>`}</tbody>
      </table>
    </section>`,
    locale,
    currentUrl
  );
  const rows = logs
    .map(
      (log) => `<tr>
        <td>${escapeHtml(new Date(log.createdAt).toLocaleString('ru-RU'))}</td>
        <td>${escapeHtml(new Date(log.updatedAt).toLocaleString('ru-RU'))}</td>
        <td><span class="status-pill ${escapeHtml(log.status)}">${escapeHtml(log.status)}</span></td>
        <td>${escapeHtml(log.fileName ?? 'PDF')}</td>
        <td>${escapeHtml(formatBytes(log.fileSizeBytes))}</td>
        <td><code>${escapeHtml(log.browserFingerprint)}</code><br><span class="muted">${escapeHtml(log.ip ?? '')}</span></td>
        <td>${log.link ? `<a href="${escapeHtml(log.link)}">${escapeHtml(log.link)}</a>` : ''}</td>
        <td>${escapeHtml(log.error ?? '')}</td>
      </tr>`
    )
    .join('');

  return layout(
    'Логи обработки',
    `<section>
      <h1>Логи обработки файлов</h1>
      <p class="muted">Страница закрыта авторизацией. Здесь показаны последние загрузки, browser fingerprint, размер файла, ссылка на отчет/job и итоговый статус.</p>
      <table>
        <thead><tr><th>Начало</th><th>Обновлено</th><th>Статус</th><th>Файл</th><th>Размер</th><th>Fingerprint</th><th>Ссылка</th><th>Ошибка</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8">Логов пока нет.</td></tr>'}</tbody>
      </table>
    </section>`,
    locale,
    currentUrl
  );
}

export function newProfilePage(error?: string, locale: Locale = 'ru', currentUrl = '/profiles/new'): string {
  const t = UI[locale];
  if (locale === 'en') {
    return layout(
      'New profile',
      `<section>
        <h1>New print profile</h1>
        ${error ? `<p class="muted">${escapeHtml(error)}</p>` : ''}
        <div class="profile-guide">
          <h2>How to set profile parameters</h2>
          <div class="profile-guide-grid">
            <article><strong>Bleed</strong><p>Backgrounds and images extend beyond the trim line. Typical value: 2-3 mm.</p></article>
            <article><strong>Safe margin</strong><p>Important text and logos stay inside the trim size so cutting does not remove meaningful content.</p></article>
            <article><strong>DPI</strong><p>Effective raster resolution. Small print usually needs 250-300 DPI.</p></article>
            <article><strong>RGB / CMYK</strong><p>RGB is risky for print because conversion can change color. CMYK is usually required.</p></article>
            <article><strong>TAC</strong><p>Total C+M+Y+K ink in one point. For flexo, limits are often around 260-300%.</p></article>
            <article><strong>Spot / Dieline</strong><p>Separate spot colors are used for die-cut lines, white ink, varnish, foil, and special operations.</p></article>
          </div>
        </div>
        <form action="/profiles?lang=en" method="post">
          <fieldset>
            <legend>General profile</legend>
            <label for="profile-name">Name</label>
            <input id="profile-name" name="name" required placeholder="Digital print, Flexo label, Plotter cut">
            <p class="hint">This name is shown in the upload profile selector.</p>
            <label for="profile-description">Description</label>
            <textarea id="profile-description" name="description" rows="3" placeholder="Machine, material, format, or special requirements."></textarea>
          </fieldset>

          <fieldset>
            <legend>Print type: digital / offset</legend>
            <p class="field-note">These checks control geometry: trim size, bleed, and safe margin for important content.</p>
            <div class="form-grid">
              <label>Artwork width, mm<input name="pageWidthMm" type="number" min="1" step="0.1" placeholder="90"></label>
              <label>Artwork height, mm<input name="pageHeightMm" type="number" min="1" step="0.1" placeholder="50"></label>
              <label>Format tolerance, mm<input name="pageToleranceMm" type="number" min="0" step="0.1" placeholder="0.5"></label>
              <label>Safe margin, mm<input name="safeMarginMm" type="number" min="0" step="0.1" placeholder="1"></label>
              <label>Bleed, mm<input name="bleedMm" type="number" min="0" step="0.1" placeholder="3"></label>
              <label>Minimum DPI<input name="minDpi" type="number" min="1" step="1" placeholder="250"></label>
            </div>
            <label class="check-row"><input name="forbidRgb" type="checkbox" checked> Forbid RGB objects and images</label>
            <label class="check-row"><input name="mustEmbedFonts" type="checkbox" checked> Require embedded fonts</label>
          </fieldset>

          <fieldset>
            <legend>Print type: labels / flexo</legend>
            <p class="field-note">Use these limits when the production line has ink, station, or die-line constraints.</p>
            <div class="form-grid">
              <label>Maximum spot colors<input name="maxSpotColors" type="number" min="1" step="1" placeholder="8"></label>
              <label>Maximum CMYK total ink, %<input name="maxTotalInkPercent" type="number" min="1" max="400" step="1" placeholder="280"></label>
            </div>
            <label class="check-row"><input name="enableDieline" type="checkbox"> Require Dieline</label>
            <label>Dieline spot names<input name="dielineSpotNames" placeholder="Dieline, DieCut, Cut"></label>
          </fieldset>

          <fieldset>
            <legend>Print type: contour cutting</legend>
            <label class="check-row"><input name="enableCutContour" type="checkbox"> Require CutContour</label>
            <label>CutContour spot names<input name="cutContourSpotNames" placeholder="CutContour, KissCut, ThruCut"></label>
          </fieldset>

          <p><button type="submit">Save profile</button></p>
        </form>
      </section>`,
      locale,
      currentUrl
    );
  }
  return layout(
    'Новый профиль',
    `<section>
      <h1>Новый профиль типографии</h1>
      ${error ? `<p class="muted">${escapeHtml(error)}</p>` : ''}
      <div class="profile-guide">
        <h2>&#1050;&#1072;&#1082; &#1079;&#1072;&#1076;&#1072;&#1074;&#1072;&#1090;&#1100; &#1087;&#1072;&#1088;&#1072;&#1084;&#1077;&#1090;&#1088;&#1099;</h2>
        <div class="profile-guide-grid">
          <article><strong>Bleed</strong><p>&#1060;&#1086;&#1085; &#1080; &#1080;&#1079;&#1086;&#1073;&#1088;&#1072;&#1078;&#1077;&#1085;&#1080;&#1103; &#1074;&#1099;&#1093;&#1086;&#1076;&#1103;&#1090; &#1079;&#1072; &#1083;&#1080;&#1085;&#1080;&#1102; &#1088;&#1077;&#1079;&#1072;. &#1054;&#1073;&#1099;&#1095;&#1085;&#1086; 2-3 mm.</p></article>
          <article><strong>&#1054;&#1090;&#1089;&#1090;&#1091;&#1087; &#1086;&#1090; &#1082;&#1088;&#1072;&#1103;</strong><p>&#1042;&#1072;&#1078;&#1085;&#1099;&#1081; &#1090;&#1077;&#1082;&#1089;&#1090; &#1080; &#1083;&#1086;&#1075;&#1086;&#1090;&#1080;&#1087;&#1099; &#1076;&#1077;&#1088;&#1078;&#1072;&#1090; &#1074;&#1085;&#1091;&#1090;&#1088;&#1080; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1072;, &#1095;&#1090;&#1086;&#1073;&#1099; &#1087;&#1086;&#1088;&#1077;&#1079;&#1082;&#1072; &#1085;&#1077; &#1089;&#1098;&#1077;&#1083;&#1072; &#1089;&#1084;&#1099;&#1089;&#1083; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;.</p></article>
          <article><strong>DPI</strong><p>&#1069;&#1092;&#1092;&#1077;&#1082;&#1090;&#1080;&#1074;&#1085;&#1086;&#1077; &#1088;&#1072;&#1079;&#1088;&#1077;&#1096;&#1077;&#1085;&#1080;&#1077; &#1088;&#1072;&#1089;&#1090;&#1088;&#1072;. &#1044;&#1083;&#1103; &#1084;&#1077;&#1083;&#1082;&#1086;&#1081; &#1087;&#1077;&#1095;&#1072;&#1090;&#1080; &#1095;&#1072;&#1097;&#1077; 250-300 DPI.</p></article>
          <article><strong>RGB / CMYK</strong><p>RGB &#1086;&#1087;&#1072;&#1089;&#1077;&#1085; &#1085;&#1077;&#1087;&#1088;&#1077;&#1076;&#1089;&#1082;&#1072;&#1079;&#1091;&#1077;&#1084;&#1099;&#1084; &#1087;&#1088;&#1077;&#1086;&#1073;&#1088;&#1072;&#1079;&#1086;&#1074;&#1072;&#1085;&#1080;&#1077;&#1084; &#1094;&#1074;&#1077;&#1090;&#1072;. &#1044;&#1083;&#1103; &#1087;&#1077;&#1095;&#1072;&#1090;&#1080; &#1086;&#1073;&#1099;&#1095;&#1085;&#1086; &#1085;&#1091;&#1078;&#1077;&#1085; CMYK.</p></article>
          <article><strong>TAC</strong><p>&#1057;&#1091;&#1084;&#1084;&#1072; C+M+Y+K &#1074; &#1090;&#1086;&#1095;&#1082;&#1077;. &#1054;&#1089;&#1086;&#1073;&#1077;&#1085;&#1085;&#1086; &#1074;&#1072;&#1078;&#1085;&#1086; &#1076;&#1083;&#1103; &#1092;&#1083;&#1077;&#1082;&#1089;&#1086;, &#1075;&#1076;&#1077; &#1083;&#1080;&#1084;&#1080;&#1090; &#1095;&#1072;&#1089;&#1090;&#1086; 260-300%.</p></article>
          <article><strong>Spot / Dieline</strong><p>&#1054;&#1090;&#1076;&#1077;&#1083;&#1100;&#1085;&#1099;&#1077; spot-&#1094;&#1074;&#1077;&#1090;&#1072; &#1085;&#1091;&#1078;&#1085;&#1099; &#1076;&#1083;&#1103; &#1074;&#1099;&#1089;&#1077;&#1095;&#1082;&#1080;, &#1073;&#1077;&#1083;&#1080;&#1083;, &#1083;&#1072;&#1082;&#1072; &#1080; &#1092;&#1086;&#1083;&#1100;&#1075;&#1080;.</p></article>
        </div>
      </div>
      <div class="profile-guide">
        <h2>&#1041;&#1099;&#1089;&#1090;&#1088;&#1099;&#1077; &#1087;&#1088;&#1077;&#1089;&#1077;&#1090;&#1099;</h2>
        <p class="field-note">&#1042;&#1099;&#1073;&#1077;&#1088;&#1080;&#1090;&#1077; &#1089;&#1090;&#1072;&#1088;&#1090;&#1086;&#1074;&#1099;&#1081; &#1090;&#1080;&#1087; &#1088;&#1072;&#1073;&#1086;&#1090;&#1099;: &#1092;&#1086;&#1088;&#1084;&#1091; &#1084;&#1086;&#1078;&#1085;&#1086; &#1076;&#1086;&#1085;&#1072;&#1089;&#1090;&#1088;&#1086;&#1080;&#1090;&#1100; &#1087;&#1086;&#1089;&#1083;&#1077; &#1072;&#1074;&#1090;&#1086;&#1079;&#1072;&#1087;&#1086;&#1083;&#1085;&#1077;&#1085;&#1080;&#1103;.</p>
        <div class="profile-presets">
          <button class="preset-button" type="button" data-profile-preset="digital"><strong>&#1062;&#1080;&#1092;&#1088;&#1072; / &#1086;&#1092;&#1089;&#1077;&#1090;</strong><span>Bleed 3 mm, safe 3 mm, 250 DPI, CMYK, TAC 300%.</span></button>
          <button class="preset-button" type="button" data-profile-preset="flexo"><strong>&#1060;&#1083;&#1077;&#1082;&#1089;&#1086; &#1101;&#1090;&#1080;&#1082;&#1077;&#1090;&#1082;&#1072;</strong><span>Bleed 2 mm, Dieline, spot colors до 8, TAC 280%.</span></button>
          <button class="preset-button" type="button" data-profile-preset="businessCard"><strong>&#1042;&#1080;&#1079;&#1080;&#1090;&#1082;&#1072; 90 x 50</strong><span>&#1055;&#1088;&#1086;&#1074;&#1077;&#1088;&#1082;&#1072; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1072; &#1080; &#1086;&#1090;&#1089;&#1090;&#1091;&#1087;&#1072; &#1074;&#1085;&#1091;&#1090;&#1088;&#1100; 1 mm.</span></button>
          <button class="preset-button" type="button" data-profile-preset="plotter"><strong>&#1055;&#1083;&#1086;&#1090;&#1090;&#1077;&#1088; / &#1089;&#1090;&#1080;&#1082;&#1077;&#1088;</strong><span>CutContour, bleed 2 mm, CMYK, spot contour names.</span></button>
        </div>
      </div>
      <form action="/profiles" method="post">
        <fieldset>
          <legend>Общие параметры профиля</legend>
          <div class="field-head">
            <label for="profile-name">Название</label>
            <button class="help-button" type="button" data-help-title="Название" data-help-body="Имя профиля, которое будет видно в списке при загрузке PDF. Используйте понятное название: например, Цифровая печать SRA3 или Флексо этикетка.">?</button>
          </div>
          <input id="profile-name" name="name" required>
          <p class="hint">Пример: Цифровая печать, Флексо этикетка, Плоттерная резка.</p>

          <div class="field-head">
            <label for="profile-description">Описание</label>
            <button class="help-button" type="button" data-help-title="Описание" data-help-body="Короткая заметка для оператора: материал, машина, формат, особые требования или когда применять этот профиль.">?</button>
          </div>
          <textarea id="profile-description" name="description" rows="3"></textarea>
        </fieldset>

        <fieldset>
          <legend>Тип печати: цифровая / офсетная</legend>
          <p class="field-note">&#1069;&#1090;&#1086;&#1090; &#1073;&#1083;&#1086;&#1082; &#1086;&#1090;&#1074;&#1077;&#1095;&#1072;&#1077;&#1090; &#1079;&#1072; &#1075;&#1077;&#1086;&#1084;&#1077;&#1090;&#1088;&#1080;&#1102; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;: &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;, &#1074;&#1099;&#1083;&#1077;&#1090;&#1099; &#1080; &#1086;&#1090;&#1089;&#1090;&#1091;&#1087; &#1074;&#1072;&#1078;&#1085;&#1099;&#1093; &#1101;&#1083;&#1077;&#1084;&#1077;&#1085;&#1090;&#1086;&#1074; &#1074;&#1085;&#1091;&#1090;&#1088;&#1100;.</p>
          <div class="row">
            <div>
              <div class="field-head">
                <label for="pageWidthMm">&#1064;&#1080;&#1088;&#1080;&#1085;&#1072; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;, &#1084;&#1084;</label>
                <button class="help-button" type="button" data-help-title="&#1064;&#1080;&#1088;&#1080;&#1085;&#1072; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;" data-help-body="&#1047;&#1072;&#1076;&#1072;&#1081;&#1090;&#1077; &#1092;&#1080;&#1085;&#1072;&#1083;&#1100;&#1085;&#1099;&#1081; &#1088;&#1072;&#1079;&#1084;&#1077;&#1088; &#1087;&#1086; TrimBox/MediaBox. &#1045;&#1089;&#1083;&#1080; &#1087;&#1086;&#1083;&#1077; &#1087;&#1091;&#1089;&#1090;&#1086;&#1077;, &#1088;&#1072;&#1079;&#1084;&#1077;&#1088; &#1089;&#1090;&#1088;&#1072;&#1085;&#1080;&#1094;&#1099; &#1085;&#1077; &#1086;&#1075;&#1088;&#1072;&#1085;&#1080;&#1095;&#1080;&#1074;&#1072;&#1077;&#1090;&#1089;&#1103;.">?</button>
              </div>
              <input id="pageWidthMm" name="pageWidthMm" type="number" step="0.1" placeholder="90">
              <p class="hint">&#1042;&#1080;&#1079;&#1080;&#1090;&#1082;&#1072;: 90. A5: 148. A4 landscape: 297.</p>
            </div>
            <div>
              <div class="field-head">
                <label for="pageHeightMm">&#1042;&#1099;&#1089;&#1086;&#1090;&#1072; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;, &#1084;&#1084;</label>
                <button class="help-button" type="button" data-help-title="&#1042;&#1099;&#1089;&#1086;&#1090;&#1072; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;" data-help-body="&#1042;&#1090;&#1086;&#1088;&#1072;&#1103; &#1089;&#1090;&#1086;&#1088;&#1086;&#1085;&#1072; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1072;. &#1055;&#1088;&#1086;&#1092;&#1080;&#1083;&#1100; &#1087;&#1088;&#1086;&#1074;&#1077;&#1088;&#1080;&#1090; &#1082;&#1072;&#1078;&#1076;&#1091;&#1102; &#1089;&#1090;&#1088;&#1072;&#1085;&#1080;&#1094;&#1091; &#1085;&#1072; &#1089;&#1086;&#1074;&#1087;&#1072;&#1076;&#1077;&#1085;&#1080;&#1077; &#1089; &#1101;&#1090;&#1080;&#1084; &#1088;&#1072;&#1079;&#1084;&#1077;&#1088;&#1086;&#1084;.">?</button>
              </div>
              <input id="pageHeightMm" name="pageHeightMm" type="number" step="0.1" placeholder="50">
              <p class="hint">&#1042;&#1080;&#1079;&#1080;&#1090;&#1082;&#1072;: 50. A5: 210. A4 landscape: 210.</p>
            </div>
          </div>
          <div class="row">
            <div>
              <div class="field-head">
                <label for="pageToleranceMm">&#1044;&#1086;&#1087;&#1091;&#1089;&#1082; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1072;, &#1084;&#1084;</label>
                <button class="help-button" type="button" data-help-title="&#1044;&#1086;&#1087;&#1091;&#1089;&#1082; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1072;" data-help-body="&#1053;&#1072; &#1089;&#1082;&#1086;&#1083;&#1100;&#1082;&#1086; &#1084;&#1080;&#1083;&#1083;&#1080;&#1084;&#1077;&#1090;&#1088;&#1086;&#1074; PDF &#1084;&#1086;&#1078;&#1077;&#1090; &#1086;&#1090;&#1083;&#1080;&#1095;&#1072;&#1090;&#1100;&#1089;&#1103; &#1086;&#1090; &#1079;&#1072;&#1076;&#1072;&#1085;&#1085;&#1086;&#1075;&#1086; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1072;. &#1054;&#1073;&#1099;&#1095;&#1085;&#1086; 0.5-1 &#1084;&#1084;.">?</button>
              </div>
              <input id="pageToleranceMm" name="pageToleranceMm" type="number" step="0.1" value="1">
              <p class="hint">&#1044;&#1083;&#1103; &#1087;&#1077;&#1095;&#1072;&#1090;&#1080; &#1086;&#1073;&#1099;&#1095;&#1085;&#1086; 1 &#1084;&#1084;, &#1076;&#1083;&#1103; &#1090;&#1086;&#1095;&#1085;&#1099;&#1093; &#1092;&#1086;&#1088;&#1084;&#1072;&#1090;&#1086;&#1074; 0.5 &#1084;&#1084;.</p>
            </div>
            <div>
              <div class="field-head">
                <label for="safeMarginMm">&#1054;&#1090;&#1089;&#1090;&#1091;&#1087; &#1086;&#1090; &#1082;&#1088;&#1072;&#1103; &#1074;&#1085;&#1091;&#1090;&#1088;&#1100;, &#1084;&#1084;</label>
                <button class="help-button" type="button" data-help-title="&#1054;&#1090;&#1089;&#1090;&#1091;&#1087; &#1086;&#1090; &#1082;&#1088;&#1072;&#1103;" data-help-body="&#1052;&#1080;&#1085;&#1080;&#1084;&#1072;&#1083;&#1100;&#1085;&#1072;&#1103; &#1076;&#1080;&#1089;&#1090;&#1072;&#1085;&#1094;&#1080;&#1103; &#1086;&#1090; &#1083;&#1080;&#1085;&#1080;&#1080; &#1088;&#1077;&#1079;&#1072; &#1076;&#1086; &#1074;&#1072;&#1078;&#1085;&#1086;&#1075;&#1086; &#1090;&#1077;&#1082;&#1089;&#1090;&#1072;, &#1083;&#1086;&#1075;&#1086;&#1090;&#1080;&#1087;&#1072; &#1080;&#1083;&#1080; &#1082;&#1086;&#1076;&#1072;. &#1044;&#1083;&#1103; &#1074;&#1080;&#1079;&#1080;&#1090;&#1086;&#1082; &#1095;&#1072;&#1089;&#1090;&#1086; 0.3-1 &#1084;&#1084;, &#1076;&#1083;&#1103; &#1083;&#1080;&#1089;&#1090;&#1086;&#1074;&#1086;&#1081; &#1087;&#1077;&#1095;&#1072;&#1090;&#1080; 3-5 &#1084;&#1084;.">?</button>
              </div>
              <input id="safeMarginMm" name="safeMarginMm" type="number" step="0.1" value="3">
              <p class="hint">&#1069;&#1090;&#1086; &#1085;&#1077; bleed: &#1101;&#1090;&#1086; &#1079;&#1072;&#1097;&#1080;&#1090;&#1085;&#1072;&#1103; &#1079;&#1086;&#1085;&#1072; &#1074;&#1085;&#1091;&#1090;&#1088;&#1080; &#1084;&#1072;&#1082;&#1077;&#1090;&#1072;.</p>
            </div>
          </div>
          <div class="row">
            <div>
              <div class="field-head">
                <label for="bleedMm">Bleed, мм</label>
                <button class="help-button" type="button" data-help-title="Bleed" data-help-body="Вылеты за линию реза. Для большинства печатных работ обычно ставят 2-3 мм. Если значение 3, PDF должен иметь bleed box минимум 3 мм.">?</button>
              </div>
              <input id="bleedMm" name="bleedMm" type="number" step="0.1" value="3">
              <p class="hint">Часто: 3 мм. Для внутренней продукции иногда 2 мм.</p>
            </div>
            <div>
              <div class="field-head">
                <label for="minDpi">Минимальный DPI</label>
                <button class="help-button" type="button" data-help-title="Минимальный DPI" data-help-body="Минимальное эффективное разрешение растровых изображений. 250 DPI подходит для большинства печатных работ, 300 DPI строже, 150 DPI допустимо только для крупноформата.">?</button>
              </div>
              <input id="minDpi" name="minDpi" type="number" value="250">
              <p class="hint">Часто: 250 или 300 DPI.</p>
            </div>
          </div>
          <div class="row">
            <div class="check-row">
              <input id="forbidRgb" name="forbidRgb" type="checkbox" checked>
              <label for="forbidRgb">Запрещать RGB</label>
              <button class="help-button" type="button" data-help-title="Запрещать RGB" data-help-body="Если включено, отчет покажет RGB-объекты и RGB-картинки. Для CMYK-печати это снижает риск непредсказуемого преобразования цвета на RIP.">?</button>
            </div>
            <div class="check-row">
              <input id="mustEmbedFonts" name="mustEmbedFonts" type="checkbox" checked>
              <label for="mustEmbedFonts">Требовать embedded fonts</label>
              <button class="help-button" type="button" data-help-title="Embedded fonts" data-help-body="Если включено, PDF должен содержать встроенные шрифты. Это защищает от замены шрифта, пропавших символов и изменения переносов.">?</button>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Тип печати: этикетки / флексо</legend>
          <div class="row">
            <div>
              <div class="field-head">
                <label for="maxSpotColors">Максимум spot colors</label>
                <button class="help-button" type="button" data-help-title="Максимум spot colors" data-help-body="Ограничение количества плашечных красок. Для флексо это помогает контролировать число секций и специальных цветов. Оставьте пустым, если ограничение не нужно.">?</button>
              </div>
              <input id="maxSpotColors" name="maxSpotColors" type="number" min="1">
              <p class="hint">Пример: 6 или 8 для флексо, пусто для цифровой печати.</p>
            </div>
            <div>
              <div class="field-head">
                <label for="maxTotalInkPercent">Максимальная сумма CMYK, %</label>
                <button class="help-button" type="button" data-help-title="Сумма красок CMYK" data-help-body="Total Ink Coverage/TAC: сумма C+M+Y+K в одной точке. Для флексо лимит зависит от материала, красок, анилоксов и сушки; часто встречаются ограничения около 260-300%. Значение 280 означает, что 80C 80M 80Y 60K уже будет на лимите.">?</button>
              </div>
              <input id="maxTotalInkPercent" name="maxTotalInkPercent" type="number" min="1" max="400" placeholder="280">
              <p class="hint">Часто для флексо: 260-300%. Оставьте пустым, если не проверять.</p>
            </div>
          </div>

          <div class="row">
            <div class="check-row">
              <input id="enableDieline" name="enableDieline" type="checkbox">
              <label for="enableDieline">Требовать Dieline</label>
              <button class="help-button" type="button" data-help-title="Dieline" data-help-body="Проверяет наличие технической линии штанца/высечки. Используйте для этикеток, упаковки и работ, где нужен отдельный контур высечки.">?</button>
            </div>
            <div>
              <div class="field-head">
                <label for="dielineSpotNames">Spot names Dieline</label>
                <button class="help-button" type="button" data-help-title="Spot names Dieline" data-help-body="Список допустимых имен spot-цветов для линии высечки через запятую. PDF пройдет проверку, если найдено одно из этих имен.">?</button>
              </div>
              <input id="dielineSpotNames" name="dielineSpotNames" value="Dieline,DieCut,Cut">
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Тип печати: контурная резка</legend>
          <div class="row">
            <div class="check-row">
              <input id="enableCutContour" name="enableCutContour" type="checkbox">
              <label for="enableCutContour">Требовать CutContour</label>
              <button class="help-button" type="button" data-help-title="CutContour" data-help-body="Проверяет наличие отдельного spot-контура для плоттерной резки. Включайте для наклеек, стикеров и контурной резки.">?</button>
            </div>
            <div>
              <div class="field-head">
                <label for="cutContourSpotNames">Spot names CutContour</label>
                <button class="help-button" type="button" data-help-title="Spot names CutContour" data-help-body="Список допустимых имен spot-цветов для резки через запятую. Частые значения: CutContour, KissCut, ThruCut.">?</button>
              </div>
              <input id="cutContourSpotNames" name="cutContourSpotNames" value="CutContour,KissCut,ThruCut">
            </div>
          </div>
        </fieldset>
        <p><button type="submit">Сохранить профиль</button></p>
      </form>
      <dialog id="field-help">
        <div class="modal-body">
          <h2 id="field-help-title"></h2>
          <p id="field-help-body"></p>
          <div class="actions"><button id="field-help-close" type="button">Закрыть</button></div>
        </div>
      </dialog>
    </section>
    <script>
      const profilePresetData = {
        digital: {
          name: '\u0426\u0438\u0444\u0440\u0430 / \u043E\u0444\u0441\u0435\u0442',
          description: '\u041E\u0431\u0449\u0438\u0439 \u043F\u0440\u043E\u0444\u0438\u043B\u044C \u0434\u043B\u044F \u043B\u0438\u0441\u0442\u043E\u0432\u043E\u0439 \u043F\u0435\u0447\u0430\u0442\u0438: CMYK, bleed 3 mm, safe 3 mm, 250 DPI.',
          pageWidthMm: '', pageHeightMm: '', pageToleranceMm: '1', bleedMm: '3', safeMarginMm: '3', minDpi: '250',
          maxSpotColors: '', maxTotalInkPercent: '300', dielineSpotNames: 'Dieline,DieCut,Cut', cutContourSpotNames: 'CutContour,KissCut,ThruCut',
          forbidRgb: true, mustEmbedFonts: true, enableDieline: false, enableCutContour: false
        },
        flexo: {
          name: '\u0424\u043B\u0435\u043A\u0441\u043E \u044D\u0442\u0438\u043A\u0435\u0442\u043A\u0430',
          description: '\u0424\u043B\u0435\u043A\u0441\u043E-\u043F\u0440\u043E\u0444\u0438\u043B\u044C \u0434\u043B\u044F \u044D\u0442\u0438\u043A\u0435\u0442\u043E\u043A: Dieline, spot colors, TAC 280%.',
          pageWidthMm: '', pageHeightMm: '', pageToleranceMm: '1', bleedMm: '2', safeMarginMm: '2', minDpi: '250',
          maxSpotColors: '8', maxTotalInkPercent: '280', dielineSpotNames: 'Dieline,DieCut,Cut', cutContourSpotNames: 'CutContour,KissCut,ThruCut',
          forbidRgb: true, mustEmbedFonts: true, enableDieline: true, enableCutContour: false
        },
        businessCard: {
          name: '\u0412\u0438\u0437\u0438\u0442\u043A\u0430 90 x 50',
          description: '\u0412\u0438\u0437\u0438\u0442\u043A\u0430 \u0441 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u043E\u0439 \u0444\u043E\u0440\u043C\u0430\u0442\u0430 90 x 50 mm \u0438 \u043E\u0442\u0441\u0442\u0443\u043F\u0430 \u043E\u0442 \u043A\u0440\u0430\u044F \u0432\u043D\u0443\u0442\u0440\u044C 1 mm.',
          pageWidthMm: '90', pageHeightMm: '50', pageToleranceMm: '1', bleedMm: '', safeMarginMm: '1', minDpi: '300',
          maxSpotColors: '', maxTotalInkPercent: '', dielineSpotNames: 'Dieline,DieCut,Cut', cutContourSpotNames: 'CutContour,KissCut,ThruCut',
          forbidRgb: true, mustEmbedFonts: true, enableDieline: false, enableCutContour: false
        },
        plotter: {
          name: '\u041F\u043B\u043E\u0442\u0442\u0435\u0440 / \u0441\u0442\u0438\u043A\u0435\u0440',
          description: '\u041D\u0430\u043A\u043B\u0435\u0439\u043A\u0438 \u0438 \u0441\u0442\u0438\u043A\u0435\u0440\u044B \u0441 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u043C CutContour.',
          pageWidthMm: '', pageHeightMm: '', pageToleranceMm: '1', bleedMm: '2', safeMarginMm: '2', minDpi: '250',
          maxSpotColors: '', maxTotalInkPercent: '280', dielineSpotNames: 'Dieline,DieCut,Cut', cutContourSpotNames: 'CutContour,KissCut,ThruCut',
          forbidRgb: true, mustEmbedFonts: true, enableDieline: false, enableCutContour: true
        }
      };
      function setProfileField(id, value) {
        const field = document.getElementById(id);
        if (field) field.value = value ?? '';
      }
      function setProfileCheck(id, value) {
        const field = document.getElementById(id);
        if (field) field.checked = Boolean(value);
      }
      document.querySelectorAll('[data-profile-preset]').forEach((button) => {
        button.addEventListener('click', () => {
          const preset = profilePresetData[button.dataset.profilePreset || ''];
          if (!preset) return;
          Object.entries(preset).forEach(([key, value]) => {
            if (typeof value === 'boolean') setProfileCheck(key, value);
            else setProfileField(key === 'name' ? 'profile-name' : key === 'description' ? 'profile-description' : key, value);
          });
        });
      });
      const helpDialog = document.getElementById('field-help');
      const helpTitle = document.getElementById('field-help-title');
      const helpBody = document.getElementById('field-help-body');
      const helpClose = document.getElementById('field-help-close');
      document.querySelectorAll('.help-button').forEach((button) => {
        button.addEventListener('click', () => {
          helpTitle.textContent = button.dataset.helpTitle || '';
          helpBody.textContent = button.dataset.helpBody || '';
          if (typeof helpDialog.showModal === 'function') helpDialog.showModal();
        });
      });
      helpClose?.addEventListener('click', () => helpDialog.close());
      helpDialog?.addEventListener('click', (event) => {
        if (event.target === helpDialog) helpDialog.close();
      });
    </script>`,
    locale,
    currentUrl
  );
}

export function profilePage(profile: ProfileView, locale: Locale = 'ru', currentUrl = `/profiles/${profile.id}`): string {
  const t = UI[locale];
  const localized = profileLocaleText(profile, locale);
  const summary = profileUiSummary(profile, locale);
  const values = summary.values
    .map((item) => `<div class="summary-item"><span>${escapeHtml(profileValueLabel(item.key, locale))}</span><strong>${escapeHtml(item.value)}</strong></div>`)
    .join('');
  const checks = summary.checks.map((item) => `<li>${escapeHtml(profileCheckLabel(item, locale))}</li>`).join('');
  const config = asRecord(profile.config);
  const technicalNotes = [
    config.pdf ? 'PDF/X / output intent' : undefined,
    config.black ? (locale === 'en' ? 'Black policy' : 'Черный цвет') : undefined,
    config.effects ? (locale === 'en' ? 'Effects and layers' : 'Эффекты и слои') : undefined,
    config.lines ? (locale === 'en' ? 'Line width' : 'Толщина линий') : undefined,
    config.whiteInk ? (locale === 'en' ? 'White ink' : 'Белила') : undefined,
    config.specialFinishes ? (locale === 'en' ? 'Special finishes' : 'Спецотделка') : undefined
  ].filter(Boolean);

  return layout(
    localized.name,
    `<section>
      <div class="profile-detail-head">
        <div>
          <h1>${escapeHtml(localized.name)}</h1>
          <p class="muted">${escapeHtml(profile.isBuiltin ? t.standardProfile : t.customProfile)}</p>
          <p>${escapeHtml(localized.description || summary.description || '')}</p>
          <div class="profile-detail-meta">
            <span>${escapeHtml(summary.type)}</span>
            <span>ID: ${escapeHtml(profile.id)}</span>
          </div>
        </div>
        <div class="profile-actions">
          <a class="button secondary" href="/profiles?lang=${locale}">${escapeHtml(t.back)}</a>
          <a class="button" href="/profiles/${escapeHtml(profile.id)}/json">${escapeHtml(t.downloadJson)}</a>
        </div>
      </div>

      <div class="profile-detail-grid">
        <article class="profile-detail-card">
          <h2>${escapeHtml(t.keyParameters)}</h2>
          <div class="profile-detail-values">${values || '<div class="summary-item"><span>Info</span><strong>Custom checks</strong></div>'}</div>
        </article>
        <article class="profile-detail-card">
          <h2>${escapeHtml(t.activeChecks)}</h2>
          <ul class="profile-check-list">${checks || '<li>custom</li>'}</ul>
        </article>
      </div>

      ${
        technicalNotes.length
          ? `<div class="profile-detail-card"><h2>${escapeHtml(t.additional)}</h2><ul class="profile-check-list">${technicalNotes.map((item) => `<li>${escapeHtml(String(item))}</li>`).join('')}</ul></div>`
          : ''
      }

      <h2>${escapeHtml(t.technicalJson)}</h2>
      <pre>${escapeHtml(JSON.stringify(profile.config, null, 2))}</pre>
    </section>`,
    locale,
    currentUrl
  );
}

export function jobCreatedPage(jobId: string, locale: Locale = 'ru', currentUrl = `/jobs/${jobId}`): string {
  return jobStatusPage({ id: jobId, status: 'queued' }, locale, currentUrl);
}

export function jobStatusPage(job: JobView, locale: Locale = 'ru', currentUrl = `/jobs/${job.id}`): string {
  const jobText =
    locale === 'en'
      ? {
          title: 'Check status',
          heading: 'Checking PDF',
          help: 'The report page will open automatically when processing is complete.',
          status: 'Status',
          error: 'Error',
          steps: ['Queued', 'PDF analysis', 'Report and preview', 'Done'],
          openReport: 'Open report now',
          labels: { uploaded: 'File uploaded', queued: 'Queued', processing: 'Analyzing PDF', done: 'Done', failed: 'Error' },
          texts: {
            uploaded: 'PDF uploaded, preparing the job...',
            queued: 'Job is waiting in the worker queue...',
            processing: 'Worker is analyzing the PDF and building the report...',
            done: 'Check complete. Opening report...',
            failed: 'Check stopped because of an error.'
          },
          refresh: 'Updating status...',
          refreshFailed: 'Could not update status. The next attempt will run in a few seconds.'
        }
      : {
          title: 'Статус проверки',
          heading: 'Проверяем PDF',
          help: 'После готовности отчета страница откроется автоматически.',
          status: 'Статус',
          error: 'Ошибка',
          steps: ['В очереди', 'Анализ PDF', 'Отчет и preview', 'Готово'],
          openReport: 'Открыть отчет сейчас',
          labels: { uploaded: 'Файл загружен', queued: 'В очереди', processing: 'Анализируем PDF', done: 'Готово', failed: 'Ошибка' },
          texts: {
            uploaded: 'PDF загружен, готовим задачу...',
            queued: 'Задача в очереди worker...',
            processing: 'Worker анализирует PDF и собирает отчет...',
            done: 'Проверка завершена. Открываем отчет...',
            failed: 'Проверка остановлена из-за ошибки.'
          },
          refresh: 'Обновляем статус...',
          refreshFailed: 'Не удалось обновить статус. Следующая попытка через несколько секунд.'
        };
  const jobReady = Boolean(job.report);
  const jobInitialProgress = progressForStatus(job.status, jobReady);
  const initialLabel = jobText.labels[job.status as keyof typeof jobText.labels] ?? job.status;
  const initialText =
    jobReady || job.status === 'done'
      ? jobText.texts.done
      : jobText.texts[job.status as keyof typeof jobText.texts] ?? jobText.texts.queued;
  return layout(
    jobText.title,
    `<section class="job-status" data-job-id="${escapeHtml(job.id)}">
      <h1>${escapeHtml(jobText.heading)}</h1>
      <p class="muted">${escapeHtml(jobText.help)}</p>
      <p>ID: <code>${escapeHtml(job.id)}</code></p>
      <p>${escapeHtml(jobText.status)}: <span id="status-pill" class="status-pill ${escapeHtml(job.status)}">${escapeHtml(initialLabel)}</span></p>
      ${job.error ? `<p id="job-error" class="muted">${escapeHtml(jobText.error)}: ${escapeHtml(job.error)}</p>` : '<p id="job-error" class="muted" hidden></p>'}

      <div class="progress-wrap" aria-live="polite">
        <div class="progress-label"><span id="progress-text">${escapeHtml(initialText)}</span><strong id="progress-percent">${jobInitialProgress}%</strong></div>
        <div class="progress"><div id="progress-bar" class="progress-bar" style="width:${jobInitialProgress}%"></div></div>
      </div>

      <div class="steps">
        ${jobText.steps.map((step, index) => `<div class="step" data-step="${escapeHtml(['queued', 'processing', 'report', 'done'][index] ?? '')}">${index + 1}. ${escapeHtml(step)}</div>`).join('')}
      </div>

      <div id="job-actions" class="actions" ${jobReady ? '' : 'hidden'}>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/report.html">${escapeHtml(jobText.openReport)}</a>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/report">JSON</a>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/preview">Preview</a>
      </div>
    </section>
    <script>
      const jobUi = ${jsonForScript(jobText)};
      const root = document.querySelector('.job-status');
      const jobId = root?.dataset.jobId;
      const statusPill = document.getElementById('status-pill');
      const progressTextEl = document.getElementById('progress-text');
      const progressPercentEl = document.getElementById('progress-percent');
      const progressBar = document.getElementById('progress-bar');
      const actions = document.getElementById('job-actions');
      const errorEl = document.getElementById('job-error');
      const progress = { uploaded:20, queued:35, processing:70, done:100, failed:100 };
      let redirected = false;

      function updateSteps(status) {
        const index = status === 'done' ? 3 : status === 'processing' ? 1 : status === 'failed' ? 1 : 0;
        document.querySelectorAll('.step').forEach((step, stepIndex) => {
          step.classList.remove('active', 'done', 'failed');
          if (status === 'failed' && stepIndex === index) step.classList.add('failed');
          else if (stepIndex < index || status === 'done') step.classList.add('done');
          else if (stepIndex === index) step.classList.add('active');
        });
      }

      function openReport(job) {
        const url = job.htmlReportUrl || ('/jobs/' + encodeURIComponent(jobId) + '/report.html');
        if (!redirected) {
          redirected = true;
          window.location.assign(url);
        }
      }

      function render(job) {
        const status = job.status || 'queued';
        const percent = progress[status] ?? 35;
        statusPill.textContent = jobUi.labels[status] || status;
        statusPill.className = 'status-pill ' + status;
        progressTextEl.textContent = jobUi.texts[status] || jobUi.refresh;
        progressPercentEl.textContent = percent + '%';
        progressBar.style.width = percent + '%';
        updateSteps(status);
        if (job.error) {
          errorEl.hidden = false;
          errorEl.textContent = jobUi.error + ': ' + job.error;
        }
        if (status === 'done' || job.htmlReportUrl) {
          actions.hidden = false;
          clearInterval(timer);
          openReport(job);
        }
        if (status === 'failed') clearInterval(timer);
      }

      async function poll() {
        if (!jobId) return;
        try {
          const response = await fetch('/jobs/' + encodeURIComponent(jobId), { headers: { Accept: 'application/json' } });
          if (!response.ok) return;
          render(await response.json());
        } catch {
          progressTextEl.textContent = jobUi.refreshFailed;
        }
      }

      updateSteps('${escapeHtml(job.status)}');
      const timer = setInterval(poll, 1500);
      poll();
    </script>`,
    locale,
    currentUrl
  );
  const ready = Boolean(job.report);
  const initialProgress = progressForStatus(job.status, ready);
  return layout(
    'Статус проверки',
    `<section class="job-status" data-job-id="${escapeHtml(job.id)}">
      <h1>Проверяем PDF</h1>
      <p class="muted">После готовности отчета страница откроется автоматически.</p>
      <p>ID: <code>${escapeHtml(job.id)}</code></p>
      <p>Статус: <span id="status-pill" class="status-pill ${escapeHtml(job.status)}">${statusLabel(job.status)}</span></p>
      ${job.error ? `<p id="job-error" class="muted">Ошибка: ${escapeHtml(job.error)}</p>` : '<p id="job-error" class="muted" hidden></p>'}

      <div class="progress-wrap" aria-live="polite">
        <div class="progress-label"><span id="progress-text">${progressText(job.status, ready)}</span><strong id="progress-percent">${initialProgress}%</strong></div>
        <div class="progress"><div id="progress-bar" class="progress-bar" style="width:${initialProgress}%"></div></div>
      </div>

      <div class="steps">
        <div class="step" data-step="queued">1. В очереди</div>
        <div class="step" data-step="processing">2. Анализ PDF</div>
        <div class="step" data-step="report">3. Отчет и preview</div>
        <div class="step" data-step="done">4. Готово</div>
      </div>

      <div id="job-actions" class="actions" ${ready ? '' : 'hidden'}>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/report.html">Открыть отчет сейчас</a>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/report">JSON</a>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/preview">Preview</a>
      </div>
    </section>
    <script>
      const root = document.querySelector('.job-status');
      const jobId = root?.dataset.jobId;
      const statusPill = document.getElementById('status-pill');
      const progressTextEl = document.getElementById('progress-text');
      const progressPercentEl = document.getElementById('progress-percent');
      const progressBar = document.getElementById('progress-bar');
      const actions = document.getElementById('job-actions');
      const errorEl = document.getElementById('job-error');
      const labels = { uploaded:'Файл загружен', queued:'В очереди', processing:'Анализируем PDF', done:'Готово', failed:'Ошибка' };
      const progress = { uploaded:20, queued:35, processing:70, done:100, failed:100 };
      const texts = { uploaded:'PDF загружен, готовим задачу...', queued:'Задача в очереди worker...', processing:'Worker анализирует PDF и собирает отчет...', done:'Проверка завершена. Открываем отчет...', failed:'Проверка остановлена из-за ошибки.' };
      let redirected = false;

      function updateSteps(status) {
        const index = status === 'done' ? 3 : status === 'processing' ? 1 : status === 'failed' ? 1 : 0;
        document.querySelectorAll('.step').forEach((step, stepIndex) => {
          step.classList.remove('active', 'done', 'failed');
          if (status === 'failed' && stepIndex === index) step.classList.add('failed');
          else if (stepIndex < index || status === 'done') step.classList.add('done');
          else if (stepIndex === index) step.classList.add('active');
        });
      }

      function openReport(job) {
        const url = job.htmlReportUrl || ('/jobs/' + encodeURIComponent(jobId) + '/report.html');
        if (!redirected) {
          redirected = true;
          window.location.assign(url);
        }
      }

      function render(job) {
        const status = job.status || 'queued';
        const percent = progress[status] ?? 35;
        statusPill.textContent = labels[status] || status;
        statusPill.className = 'status-pill ' + status;
        progressTextEl.textContent = texts[status] || 'Обновляем статус...';
        progressPercentEl.textContent = percent + '%';
        progressBar.style.width = percent + '%';
        updateSteps(status);
        if (job.error) {
          errorEl.hidden = false;
          errorEl.textContent = 'Ошибка: ' + job.error;
        }
        if (status === 'done' || job.htmlReportUrl) {
          actions.hidden = false;
          clearInterval(timer);
          openReport(job);
        }
        if (status === 'failed') clearInterval(timer);
      }

      async function poll() {
        if (!jobId) return;
        try {
          const response = await fetch('/jobs/' + encodeURIComponent(jobId), { headers: { Accept: 'application/json' } });
          if (!response.ok) return;
          render(await response.json());
        } catch {
          progressTextEl.textContent = 'Не удалось обновить статус. Следующая попытка через несколько секунд.';
        }
      }

      updateSteps('${escapeHtml(job.status)}');
      const timer = setInterval(poll, 1500);
      poll();
    </script>`,
    locale,
    currentUrl
  );
}

function statusLabel(status: string): string {
  return (
    {
      uploaded: 'Файл загружен',
      queued: 'В очереди',
      processing: 'Анализируем PDF',
      done: 'Готово',
      failed: 'Ошибка'
    }[status] ?? escapeHtml(status)
  );
}

function progressForStatus(status: string, ready: boolean): number {
  if (ready || status === 'done') return 100;
  if (status === 'processing') return 70;
  if (status === 'uploaded') return 20;
  if (status === 'failed') return 100;
  return 35;
}

function progressText(status: string, ready: boolean): string {
  if (ready || status === 'done') return 'Проверка завершена. Открываем отчет...';
  if (status === 'processing') return 'Worker анализирует PDF и собирает отчет...';
  if (status === 'uploaded') return 'PDF загружен, готовим задачу...';
  if (status === 'failed') return 'Проверка остановлена из-за ошибки.';
  return 'Задача в очереди worker...';
}
