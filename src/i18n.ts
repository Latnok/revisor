import type { FastifyRequest } from 'fastify';

export type Locale = 'ru' | 'en';

export const DEFAULT_LOCALE: Locale = 'ru';
export const SUPPORTED_LOCALES: Locale[] = ['ru', 'en'];
export const LOCALE_COOKIE = 'prepress_lang';

export type LocalizedText = {
  ru?: string;
  en?: string;
};

export type LocalizedProfileText = {
  name?: string;
  description?: string;
};

export type LocalizedProfileConfig = {
  locales?: Partial<Record<Locale, LocalizedProfileText>>;
  name?: unknown;
  description?: unknown;
};

export function normalizeLocale(value: unknown): Locale | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LOCALES.includes(normalized as Locale) ? (normalized as Locale) : undefined;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

function queryLocale(request: FastifyRequest): Locale | undefined {
  const query = request.query as { lang?: unknown } | undefined;
  return normalizeLocale(query?.lang);
}

export function localeFromAcceptLanguage(value: unknown): Locale | undefined {
  if (typeof value !== 'string') return undefined;
  const candidates = value
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params
        .map((param) => param.trim())
        .find((param) => param.startsWith('q='))
        ?.slice(2);
      return { locale: normalizeLocale(tag), q: q === undefined ? 1 : Number(q) };
    })
    .filter((item): item is { locale: Locale; q: number } => Boolean(item.locale) && Number.isFinite(item.q))
    .sort((a, b) => b.q - a.q);
  return candidates[0]?.locale;
}

export function resolveLocale(request: FastifyRequest): Locale {
  return (
    queryLocale(request) ??
    normalizeLocale(parseCookies(request.headers.cookie)[LOCALE_COOKIE]) ??
    localeFromAcceptLanguage(request.headers['accept-language']) ??
    DEFAULT_LOCALE
  );
}

export function shouldPersistLocale(request: FastifyRequest): boolean {
  return Boolean(queryLocale(request));
}

export function localeCookieHeader(locale: Locale): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function localizedText(value: LocalizedText | undefined, locale: Locale, fallback = ''): string {
  return value?.[locale] ?? value?.[DEFAULT_LOCALE] ?? value?.en ?? fallback;
}

export function profileLocaleText(profile: { name?: string | null; description?: string | null; config: unknown }, locale: Locale): {
  name: string;
  description: string;
  hasLocale: boolean;
} {
  const config =
    profile.config && typeof profile.config === 'object' && !Array.isArray(profile.config)
      ? (profile.config as LocalizedProfileConfig)
      : {};
  const localeEntry = config.locales?.[locale];
  const fallbackEntry = config.locales?.[DEFAULT_LOCALE] ?? config.locales?.en;
  return {
    name: localeEntry?.name ?? fallbackEntry?.name ?? profile.name ?? (typeof config.name === 'string' ? config.name : ''),
    description:
      localeEntry?.description ??
      fallbackEntry?.description ??
      profile.description ??
      (typeof config.description === 'string' ? config.description : ''),
    hasLocale: Boolean(localeEntry?.name || localeEntry?.description)
  };
}

export function languageSwitcherUrl(currentUrl: string, locale: Locale): string {
  const url = new URL(currentUrl, 'http://local');
  url.searchParams.set('lang', locale);
  return `${url.pathname}${url.search}${url.hash}`;
}
