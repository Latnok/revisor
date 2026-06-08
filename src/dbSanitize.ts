const POSTGRES_TEXT_UNSUPPORTED = /\u0000/g;

export function sanitizePostgresText(value: string): string {
  return value.replace(POSTGRES_TEXT_UNSUPPORTED, '');
}

export function sanitizePostgresJson<T>(value: T): T {
  if (typeof value === 'string') return sanitizePostgresText(value) as T;
  if (Array.isArray(value)) return value.map((item) => sanitizePostgresJson(item)) as T;
  if (!value || typeof value !== 'object') return value;
  if (value instanceof Date) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [key, sanitizePostgresJson(nestedValue)])
  ) as T;
}
