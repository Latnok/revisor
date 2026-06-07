import path from 'node:path';
import { analyzePdf } from '../preflight/analyzePdf.js';
import { runChecks } from '../preflight/runChecks.js';
import { checkSafeMargin } from '../preflight/checks/safeMargin.js';
import { buildReport } from '../reports/buildReport.js';
import { generatePreview } from '../preflight/tools/preview.js';
import type { ProfileConfig } from '../preflight/types.js';
import fs from 'node:fs/promises';

async function main(): Promise<void> {
  const [filePath, profilePath] = process.argv.slice(2);
  if (!filePath || !profilePath) {
    console.error('Usage: npm run preflight -- ./file.pdf ./profiles/digital-print.json');
    process.exit(1);
  }

  const profile = JSON.parse(await fs.readFile(profilePath, 'utf8')) as ProfileConfig;
  const analysis = await analyzePdf(filePath);
  const issues = [
    ...runChecks(analysis, profile),
    ...(await checkSafeMargin(filePath, analysis, profile))
  ];
  const report = buildReport(analysis, profile, issues, path.basename(filePath));
  const previewOutput = path.join(path.dirname(filePath), `${path.basename(filePath, path.extname(filePath))}.preview.png`);
  await generatePreview(filePath, previewOutput);
  console.log(JSON.stringify({ ...report, previewPath: previewOutput }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
