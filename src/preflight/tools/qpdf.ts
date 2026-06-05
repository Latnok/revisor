import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execa } from 'execa';

const COLOR_SPACE_NAMES = ['DeviceRGB', 'DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] as const;

function decodePdfName(name: string): string {
  return name.replace(/#([0-9A-Fa-f]{2})/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function compactContext(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 240);
}

function extractRgbObjects(qdfText: string): Array<{ objectId: string; context: string }> {
  const objects = new Map<string, string>();
  const objectRegex = /(\d+)\s+(\d+)\s+obj\b([\s\S]*?)\bendobj\b/g;

  for (const match of qdfText.matchAll(objectRegex)) {
    const objectId = `${match[1]} ${match[2]}`;
    const body = match[3] ?? '';
    const rgbIndex = body.indexOf('/DeviceRGB');
    if (rgbIndex === -1) continue;
    const start = Math.max(0, rgbIndex - 90);
    const end = Math.min(body.length, rgbIndex + 150);
    objects.set(objectId, compactContext(body.slice(start, end)));
  }

  return [...objects.entries()].map(([objectId, context]) => ({ objectId, context }));
}

export function extractQdfSignals(qdfText: string): {
  colorSpaces: string[];
  spotColors: string[];
  rgbObjects: Array<{ objectId: string; context: string }>;
  hasRgb: boolean;
  hasCmyk: boolean;
  hasDeviceN: boolean;
  hasSeparation: boolean;
} {
  const colorSpaces = COLOR_SPACE_NAMES.filter((name) => qdfText.includes(`/${name}`));
  const spotColors = new Set<string>();
  const separationRegex = /\/Separation\s+\/([^\s/\[\]<>]+)/g;
  const deviceNRegex = /\/DeviceN\s*\[\s*([^\]]+)\]/g;

  for (const match of qdfText.matchAll(separationRegex)) {
    spotColors.add(decodePdfName(match[1]));
  }

  for (const match of qdfText.matchAll(deviceNRegex)) {
    for (const nameMatch of match[1].matchAll(/\/([^\s/\[\]<>]+)/g)) {
      spotColors.add(decodePdfName(nameMatch[1]));
    }
  }

  const visibleSpotColors = [...spotColors]
    .filter((name) => !['All', 'None'].includes(name))
    .sort((a, b) => a.localeCompare(b));

  return {
    colorSpaces,
    spotColors: visibleSpotColors,
    rgbObjects: extractRgbObjects(qdfText),
    hasRgb: colorSpaces.includes('DeviceRGB'),
    hasCmyk: colorSpaces.includes('DeviceCMYK'),
    hasDeviceN: colorSpaces.includes('DeviceN'),
    hasSeparation: colorSpaces.includes('Separation')
  };
}

export async function readQdfSignals(filePath: string): Promise<ReturnType<typeof extractQdfSignals>> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'prepress-qdf-'));
  const outputPath = path.join(dir, 'output.qdf.pdf');
  try {
    await execa('qpdf', ['--qdf', '--object-streams=disable', filePath, outputPath]);
    const qdfText = await fs.readFile(outputPath, 'latin1');
    return extractQdfSignals(qdfText);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
