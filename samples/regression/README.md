# Regression PDF Samples

Small hand-authored PDFs for preflight regression checks:

- `rgb-object.pdf` - DeviceRGB vector fill.
- `missing-font.pdf` - base font reference without embedded font data.
- `no-bleed-box.pdf` - TrimBox exists but BleedBox is missing.
- `rasterized-cut-contour.pdf` - CutContour spot color used only through an image XObject.
- `rich-black-text.pdf` - text painted with rich CMYK black.
- `hidden-layer.pdf` - optional content group listed in `/OFF`.

Regenerate equivalent fixtures with `npm run samples:regression` when Node can run in the local environment.
