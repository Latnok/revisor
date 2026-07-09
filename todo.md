# TODO

## English localization follow-up

- [x] Full UI text audit: localize upload, profile creation/import, logs, job status pages, empty states, validation errors, and client-side messages.
- [x] Localize known report issue messages and humanizers: RGB, DPI, bleed/safe zone, fonts, TAC, spot colors, PDF/X, CutContour, Dieline.
- [x] Expand route/render tests: `Set-Cookie` for `?lang`, upload stores `Job.language`, profile import writes `config.locales`, public reports use job language.
- [x] Polish admin pages: logs and job status labels, tables, dates, errors, and empty states in RU/EN.
- [ ] Improve profile translation workflow: explain RU/EN profile metadata and add a way to add/edit translations for existing profiles.
- [ ] SEO/meta polish: localized page titles, `hreflang`, canonical links, and localized Open Graph data.
- [ ] Add E2E smoke: open EN UI, upload sample PDF, wait for report, verify EN report/share/status controls.
