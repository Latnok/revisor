# TODO

## English localization follow-up

- [x] Full UI text audit: localize upload, profile creation/import, logs, job status pages, empty states, validation errors, and client-side messages.
- [x] Localize known report issue messages and humanizers: RGB, DPI, bleed/safe zone, fonts, TAC, spot colors, PDF/X, CutContour, Dieline.
- [x] Expand route/render tests: `Set-Cookie` for `?lang`, upload stores `Job.language`, profile import writes `config.locales`, public reports use job language.
- [x] Polish admin pages: logs and job status labels, tables, dates, errors, and empty states in RU/EN.
- [x] Improve profile translation workflow: explain RU/EN profile metadata and add a way to add/edit translations for existing profiles.
- [x] SEO/meta polish: localized page titles, `hreflang`, canonical links, and localized Open Graph data.
- [x] Add E2E smoke: open EN UI, upload sample PDF, wait for report, verify EN report/share/status controls.

## Production and product improvements

- [x] Check `https://pre-press.pro/` availability: DNS, firewall, reverse proxy, Docker bind/ports, TLS, `/healthz`. Current local check result: `Invoke-WebRequest` fails with connection closed during receive for `/` and `/healthz`.
- [x] Add external smoke/uptime checks for `/healthz`, `/`, upload flow, and public `/r/:token` reports.
- [x] Verify production env: `TRUST_PROXY=true` behind a proxy, `SECURE_COOKIES=true` on HTTPS, and correct `APP_BIND`.
- [x] Restrict `POST /r/:token/issues/status`: read-only share links plus separate editable/admin access.
- [x] Close or reassess public access to `/jobs/:id/...`; keep only `/r/:token` public.
- [x] Improve upload UX: drag-and-drop, visible file limit, client-side file validation, saved report period and profile.
- [x] Improve reports with groups for critical fixes, recommended fixes, and technical information.
- [x] Hide admin navigation from unauthenticated production users.
- [x] Split page entrypoints for layout, upload, profiles, logs, and job status components.
- [x] Move CSS out of HTML strings into a static asset with cache headers.
- [x] Add confidence levels for heuristic PDF checks.
- [x] Add sample PDFs for RGB, missing fonts, no bleed, rasterized CutContour, rich black text, and hidden layers.
- [x] Add tests that forbid issue status changes without edit access.
- [x] Add route tests for separating public `/r/:token` routes from internal `/jobs/:id` routes.
