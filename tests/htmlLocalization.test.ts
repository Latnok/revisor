import { describe, expect, it } from 'vitest';
import { jobStatusPage, newProfilePage, processingLogsPage, profilePage, profilesPage, uploadPage } from '../src/api/html.js';

const profile = {
  id: 'digital',
  name: 'Цифровая печать',
  description: 'Fallback',
  isBuiltin: true,
  config: {
    locales: {
      ru: { name: 'Цифровая печать', description: 'Профиль для цифровой печати' },
      en: { name: 'Digital print', description: 'Profile for digital print' }
    },
    type: 'digital',
    colors: { forbidRgb: true },
    images: { minDpi: 250 }
  }
};

describe('localized html pages', () => {
  it('renders the upload page in English', () => {
    const html = uploadPage([profile], 'en', '/?lang=en');

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('Automatic');
    expect(html).toContain('Upload artwork');
    expect(html).toContain('Digital print');
    expect(html).toContain('Start check');
  });

  it('renders profile import and creation UI in English', () => {
    const listHtml = profilesPage([profile], 'en', '/profiles?lang=en');
    const formHtml = newProfilePage(undefined, 'en', '/profiles/new?lang=en');
    const detailHtml = profilePage(profile, 'en', '/profiles/digital?lang=en');

    expect(listHtml).toContain('Import profile from JSON');
    expect(listHtml).toContain('/profiles/import?lang=en');
    expect(formHtml).toContain('New print profile');
    expect(formHtml).toContain('Maximum CMYK total ink');
    expect(formHtml).toContain('/profiles?lang=en');
    expect(detailHtml).toContain('Profile translations');
    expect(detailHtml).toContain('/profiles/digital/translations?lang=en');
    expect(detailHtml).toContain('English name');
  });

  it('renders logs and job status in English', () => {
    const logsHtml = processingLogsPage([], 'en', '/logs?lang=en');
    const statusHtml = jobStatusPage({ id: 'job-1', status: 'queued' }, 'en', '/jobs/job-1?lang=en');

    expect(logsHtml).toContain('File processing logs');
    expect(logsHtml).toContain('No logs yet.');
    expect(statusHtml).toContain('Checking PDF');
    expect(statusHtml).toContain('Job is waiting in the worker queue');
    expect(statusHtml).toContain('Open report now');
  });

  it('renders admin pages cleanly in Russian', () => {
    const logsHtml = processingLogsPage([], 'ru', '/logs?lang=ru');
    const statusHtml = jobStatusPage({ id: 'job-1', status: 'failed', error: 'boom' }, 'ru', '/jobs/job-1?lang=ru');

    expect(logsHtml).toContain('Логи обработки файлов');
    expect(logsHtml).toContain('Логов пока нет.');
    expect(statusHtml).toContain('Проверяем PDF');
    expect(statusHtml).toContain('Ошибка: boom');
    expect(statusHtml).not.toContain('Р›');
    expect(statusHtml).not.toContain('Рџ');
    expect(logsHtml).not.toContain('Р›');
  });
});
