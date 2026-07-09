import { describe, expect, it } from 'vitest';
import { languageSwitcherUrl, localeFromAcceptLanguage, normalizeLocale, profileLocaleText, resolveLocale } from '../src/i18n.js';
import type { FastifyRequest } from 'fastify';

function request(input: { query?: unknown; cookie?: string; acceptLanguage?: string }): FastifyRequest {
  return {
    query: input.query ?? {},
    headers: {
      cookie: input.cookie,
      'accept-language': input.acceptLanguage
    }
  } as FastifyRequest;
}

describe('i18n', () => {
  it('normalizes supported locales', () => {
    expect(normalizeLocale('en-US')).toBe('en');
    expect(normalizeLocale('ru_RU')).toBe('ru');
    expect(normalizeLocale('de')).toBeUndefined();
  });

  it('resolves locale by query, cookie, accept-language and default order', () => {
    expect(resolveLocale(request({ query: { lang: 'en' }, cookie: 'prepress_lang=ru', acceptLanguage: 'ru' }))).toBe('en');
    expect(resolveLocale(request({ cookie: 'prepress_lang=en', acceptLanguage: 'ru' }))).toBe('en');
    expect(resolveLocale(request({ acceptLanguage: 'fr;q=1,en;q=.8,ru;q=.5' }))).toBe('en');
    expect(resolveLocale(request({ query: { lang: 'bad' }, acceptLanguage: 'de' }))).toBe('ru');
  });

  it('parses accept-language quality values', () => {
    expect(localeFromAcceptLanguage('ru;q=.4,en-US;q=.9')).toBe('en');
  });

  it('builds language switcher URLs without losing existing params', () => {
    expect(languageSwitcherUrl('/profiles?foo=1#top', 'en')).toBe('/profiles?foo=1&lang=en#top');
  });

  it('returns localized profile text and locale availability', () => {
    const profile = {
      name: 'Fallback',
      description: 'Fallback description',
      config: {
        locales: {
          ru: { name: 'Русский профиль', description: 'Русское описание' },
          en: { name: 'English profile', description: 'English description' }
        }
      }
    };

    expect(profileLocaleText(profile, 'en')).toEqual({
      name: 'English profile',
      description: 'English description',
      hasLocale: true
    });
  });
});
