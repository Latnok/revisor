# Prepress Checker MVP

TypeScript/Node.js MVP for PDF preflight checks with print profiles, JSON reports, printable HTML reports, a simple upload form, and custom print profile forms.

## Run With Docker

Create a local `.env` from `.env.example` and replace all `change-me-*` values.

```bash
docker compose up --build
```

Open:

```text
http://localhost:3000
```

The compose setup starts PostgreSQL, Redis, a one-shot Prisma migration service, the Fastify API, the BullMQ worker, and an uploads cleanup service. The production compose file requires basic auth, keeps PostgreSQL and Redis off the host network, seeds builtin profiles on startup, stores uploads in a named volume, and applies CPU/RAM/pid/tmpfs limits to the app, worker, migration, and cleanup containers.

For production behind an HTTPS reverse proxy, keep the app bound to loopback and enable proxy-aware secure sessions:

```text
APP_BIND=127.0.0.1
TRUST_PROXY=true
SECURE_COOKIES=true
```

External smoke checks can verify the public deployment without touching local state:

```bash
npm run smoke:production
PRODUCTION_SMOKE_UPLOAD=true npm run smoke:production
```

Upload abuse protection is configured with:

```text
UPLOAD_RATE_WINDOW_MS=60000
UPLOAD_RATE_MAX=5
UPLOAD_CONCURRENT_MAX=2
QUEUE_DEPTH_MAX=20
```

Old job artifacts and database records are removed by the cleanup service:

```text
CLEANUP_RETENTION_DAYS=3
REPORT_RETENTION_DAYS=3
CLEANUP_INTERVAL_MS=86400000
```

When a report is generated, the worker creates a public `/r/<token>` link. The link can be shared without login and stays available for the selected upload retention period. Report issues have workflow statuses stored in the database: `надо сделать`, `в процессе`, `сделано`, `требуется помощь`.

Report links use a per-upload retention value from 1 to 7 days. `REPORT_RETENTION_DAYS` is the default when the upload form or API request does not send `reportRetentionDays`.

Run cleanup once manually with:

```bash
npm run cleanup:jobs
```

## CLI

Inside the container or any environment with Node.js and the PDF tools installed:

```bash
npm run preflight -- ./file.pdf ./profiles/digital-print.json
```

Required PDF tools:

```text
pdfinfo, pdffonts, pdfimages, qpdf, pdftoppm
```

## Useful Commands

```bash
npm run typecheck
npm test
npm run build
npm run seed
```

## MVP Limits

The PDF analysis is intentionally heuristic. It scans CLI output and QDF text for practical preflight signals, but it does not implement a full PDF parser, strict overprint validation, auto-fix, auth, payments, AI, or non-PDF formats.
