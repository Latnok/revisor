import { describe, expect, it } from 'vitest';
import { sanitizePostgresJson, sanitizePostgresText } from '../src/dbSanitize.js';

describe('Postgres sanitizers', () => {
  it('removes null bytes from text values', () => {
    expect(sanitizePostgresText('a\u0000b')).toBe('ab');
  });

  it('removes null bytes from nested json strings', () => {
    const date = new Date('2026-06-08T00:00:00.000Z');
    const value = sanitizePostgresJson({
      name: 'file\u0000.pdf',
      nested: [{ message: 'bad\u0000text' }],
      date
    });

    expect(value).toEqual({
      name: 'file.pdf',
      nested: [{ message: 'badtext' }],
      date
    });
    expect(value.date).toBe(date);
  });
});
