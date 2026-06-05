# Prepress Checker MVP

TypeScript/Node.js MVP for PDF preflight checks with print profiles, JSON reports, printable HTML reports, a simple upload form, and custom print profile forms.

## Run With Docker

```bash
docker compose up --build
```

Open:

```text
http://localhost:3000
```

The compose setup starts PostgreSQL, Redis, the Fastify API, and the BullMQ worker. The API and worker run `prisma db push` with retry and seed the builtin profiles on startup.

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
npm run seed
```

## MVP Limits

The PDF analysis is intentionally heuristic. It scans CLI output and QDF text for practical preflight signals, but it does not implement a full PDF parser, strict overprint validation, auto-fix, auth, payments, AI, or non-PDF formats.
