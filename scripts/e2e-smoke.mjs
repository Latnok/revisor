import fs from 'node:fs/promises';
import path from 'node:path';

const baseUrl = (process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, '');
const samplePdf = process.env.E2E_SAMPLE_PDF ?? path.resolve('samples', 'sample.pdf');
const preferredProfileId = process.env.E2E_PROFILE_ID ?? 'business-card-90x50';
const basicUser = process.env.E2E_BASIC_USER ?? process.env.PREPRESS_BASIC_USER;
const basicPassword = process.env.E2E_BASIC_PASSWORD ?? process.env.PREPRESS_BASIC_PASSWORD;
const timeoutMs = Number(process.env.E2E_TIMEOUT_MS ?? 120_000);

function authHeaders() {
  if (!basicUser || !basicPassword) return {};
  return {
    authorization: `Basic ${Buffer.from(`${basicUser}:${basicPassword}`).toString('base64')}`
  };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(pathname, init = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    redirect: 'follow',
    ...init,
    headers: {
      ...authHeaders(),
      ...(init.headers ?? {})
    }
  });
  return response;
}

async function text(pathname, init) {
  const response = await request(pathname, init);
  const body = await response.text();
  assert(response.ok, `${pathname} returned ${response.status}: ${body.slice(0, 300)}`);
  return body;
}

function profileIdFromUploadPage(html) {
  if (html.includes(`value="${preferredProfileId}"`)) return preferredProfileId;
  const match = html.match(/<option\s+value="([^"]+)"/i);
  return match?.[1];
}

async function uploadSample(profileId) {
  const file = await fs.readFile(samplePdf);
  const form = new FormData();
  form.append('profileId', profileId);
  form.append('language', 'en');
  form.append('reportRetentionDays', '1');
  form.append('file', new Blob([file], { type: 'application/pdf' }), path.basename(samplePdf));

  const response = await request('/jobs?lang=en', {
    method: 'POST',
    headers: { accept: 'application/json' },
    body: form
  });
  const body = await response.text();
  assert(response.ok, `/jobs upload returned ${response.status}: ${body.slice(0, 300)}`);
  const json = JSON.parse(body);
  assert(json.jobId, 'Upload response did not contain jobId');
  return json.jobId;
}

async function waitForReport(jobId) {
  const started = Date.now();
  let lastStatus = 'unknown';
  while (Date.now() - started < timeoutMs) {
    const response = await request(`/jobs/${encodeURIComponent(jobId)}`, {
      headers: { accept: 'application/json' }
    });
    const body = await response.text();
    assert(response.ok, `/jobs/${jobId} returned ${response.status}: ${body.slice(0, 300)}`);
    const json = JSON.parse(body);
    lastStatus = json.status;
    if (json.status === 'failed') throw new Error(`Job failed: ${json.error ?? 'unknown error'}`);
    if (json.htmlReportUrl) return json.htmlReportUrl;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error(`Timed out waiting for report, last status: ${lastStatus}`);
}

async function main() {
  const uploadHtml = await text('/?lang=en');
  assert(uploadHtml.includes('<html lang="en">'), 'Upload page is not rendered in English');
  assert(uploadHtml.includes('Upload artwork'), 'Upload page missing English upload copy');
  assert(uploadHtml.includes('hreflang="en"'), 'Upload page missing hreflang links');

  const profileId = profileIdFromUploadPage(uploadHtml);
  assert(profileId, 'No profile option found on upload page');

  const jobId = await uploadSample(profileId);
  const reportUrl = await waitForReport(jobId);
  const reportPath = reportUrl.startsWith('http') ? new URL(reportUrl).pathname : reportUrl;
  const reportHtml = await text(reportPath);

  assert(reportHtml.includes('<html lang="en">'), 'Report is not rendered in English');
  assert(reportHtml.includes('Report link'), 'Report share box is missing or not in English');
  assert(reportHtml.includes('data-share-copy'), 'Report copy/share control is missing');
  assert(reportHtml.includes('data-report-filter'), 'Report issue filters are missing');
  assert(reportHtml.includes('data-issue-status-button'), 'Report issue status buttons are missing');
  assert(reportHtml.includes('to do') || reportHtml.includes('in progress'), 'Report issue status labels are missing');

  console.log(
    JSON.stringify(
      {
        ok: true,
        baseUrl,
        profileId,
        jobId,
        reportUrl: `${baseUrl}${reportPath}`
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
