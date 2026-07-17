import fs from 'node:fs/promises';
import path from 'node:path';

const baseUrl = (process.env.PRODUCTION_SMOKE_BASE_URL ?? 'https://pre-press.pro').replace(/\/+$/, '');
const samplePdf = process.env.PRODUCTION_SMOKE_SAMPLE_PDF ?? path.resolve('samples', 'sample.pdf');
const runUpload = process.env.PRODUCTION_SMOKE_UPLOAD === 'true';
const preferredProfileId = process.env.PRODUCTION_SMOKE_PROFILE_ID;
const basicUser = process.env.PRODUCTION_SMOKE_BASIC_USER ?? process.env.PREPRESS_BASIC_USER;
const basicPassword = process.env.PRODUCTION_SMOKE_BASIC_PASSWORD ?? process.env.PREPRESS_BASIC_PASSWORD;
const timeoutMs = Number(process.env.PRODUCTION_SMOKE_TIMEOUT_MS ?? 120_000);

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
  return fetch(`${baseUrl}${pathname}`, {
    redirect: 'follow',
    ...init,
    headers: {
      ...authHeaders(),
      ...(init.headers ?? {})
    }
  });
}

async function checkedText(pathname, init) {
  const response = await request(pathname, init);
  const body = await response.text();
  assert(response.ok, `${pathname} returned ${response.status}: ${body.slice(0, 300)}`);
  return body;
}

function profileIdFromUploadPage(html) {
  if (preferredProfileId && html.includes(`value="${preferredProfileId}"`)) return preferredProfileId;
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
  return { jobId: json.jobId, cookie: response.headers.get('set-cookie') };
}

async function waitForReport(jobId, cookie) {
  const started = Date.now();
  let lastStatus = 'unknown';
  while (Date.now() - started < timeoutMs) {
    const response = await request(`/jobs/${encodeURIComponent(jobId)}`, {
      headers: { accept: 'application/json', ...(cookie ? { cookie } : {}) }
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
  const health = await request('/healthz');
  assert(health.ok, `/healthz returned ${health.status}`);
  const uploadHtml = await checkedText('/?lang=en');
  assert(uploadHtml.includes('<html lang="en">'), 'Upload page is not rendered in English');
  assert(uploadHtml.includes('Upload artwork'), 'Upload page missing English upload copy');

  const result = { ok: true, baseUrl, healthz: true, uploadPage: true, uploadFlow: false };

  if (runUpload) {
    const profileId = profileIdFromUploadPage(uploadHtml);
    assert(profileId, 'No profile option found on upload page');
    const upload = await uploadSample(profileId);
    const reportUrl = await waitForReport(upload.jobId, upload.cookie);
    const reportPath = reportUrl.startsWith('http') ? new URL(reportUrl).pathname : reportUrl;
    const reportHtml = await checkedText(reportPath);
    assert(reportHtml.includes('<html lang="en">'), 'Report is not rendered in English');
    assert(reportHtml.includes('Report link'), 'Report share box is missing or not in English');
    Object.assign(result, { uploadFlow: true, profileId, jobId: upload.jobId, reportUrl: `${baseUrl}${reportPath}` });
  }

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
