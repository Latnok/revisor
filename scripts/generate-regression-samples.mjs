import fs from 'node:fs/promises';
import path from 'node:path';

const outDir = path.resolve('samples', 'regression');

function pdf(objects, root = '1 0 R') {
  const header = '%PDF-1.4\n';
  let body = '';
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(header.length + body.length);
    body += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = header.length + body.length;
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${objects.length + 1} /Root ${root} >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF',
    ''
  ].join('\n');
  return header + body + xref;
}

function stream(value) {
  return `<< /Length ${Buffer.byteLength(value, 'utf8')} >>\nstream\n${value}\nendstream`;
}

function onePage({ resources = '<< >>', contents, pageExtra = '' }) {
  return pdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] ${pageExtra} /Resources ${resources} /Contents 4 0 R >>`,
    stream(contents)
  ]);
}

async function write(name, data) {
  await fs.writeFile(path.join(outDir, name), data, 'utf8');
}

await fs.mkdir(outDir, { recursive: true });

await write(
  'rgb-object.pdf',
  onePage({
    contents: '1 0 0 rg\n40 40 220 120 re\nf\n'
  })
);

await write(
  'missing-font.pdf',
  onePage({
    resources: '<< /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>',
    contents: 'BT /F1 24 Tf 40 110 Td (Text uses a base font that is not embedded) Tj ET\n'
  })
);

await write(
  'no-bleed-box.pdf',
  onePage({
    pageExtra: '/TrimBox [0 0 300 200]',
    contents: '0 0 0 1 k\n0 0 300 200 re\nS\n'
  })
);

await write(
  'rasterized-cut-contour.pdf',
  onePage({
    resources:
      '<< /ColorSpace << /CS1 [ /Separation /CutContour /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 1 0 0] /N 1 >> ] >> /XObject << /Im1 << /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length 3 >> >> >>',
    contents: '/CS1 cs 1 scn\nq 120 0 0 80 90 60 cm /Im1 Do Q\n'
  })
);

await write(
  'rich-black-text.pdf',
  onePage({
    resources: '<< /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>',
    contents: 'BT /F1 28 Tf 0.6 0.5 0.5 1 k 40 110 Td (Rich black text) Tj ET\n'
  })
);

await write(
  'hidden-layer.pdf',
  pdf([
    '<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [5 0 R] /D << /OFF [5 0 R] >> >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Properties << /OC1 5 0 R >> >> /Contents 4 0 R >>',
    stream('/OC /OC1 BDC\n0 0 1 rg\n40 40 220 120 re\nf\nEMC\n'),
    '<< /Type /OCG /Name (Hidden production layer) >>'
  ])
);

console.log(`Generated regression samples in ${outDir}`);
