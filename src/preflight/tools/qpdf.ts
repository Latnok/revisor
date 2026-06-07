import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execa } from 'execa';
import { config } from '../../config.js';

const COLOR_SPACE_NAMES = ['DeviceRGB', 'DeviceCMYK', 'DeviceGray', 'Separation', 'DeviceN'] as const;

function decodePdfName(name: string): string {
  return name.replace(/#([0-9A-Fa-f]{2})/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function compactContext(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 240);
}

function pdfString(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.replace(/\\([()\\])/g, '$1').trim();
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

function extractCmykInkSamples(qdfText: string): Array<{
  objectId: string;
  operator: 'k' | 'K';
  c: number;
  m: number;
  y: number;
  k: number;
  totalPercent: number;
  isText: boolean;
  context: string;
}> {
  const samples = new Map<string, {
    objectId: string;
    operator: 'k' | 'K';
    c: number;
    m: number;
    y: number;
    k: number;
    totalPercent: number;
    isText: boolean;
    context: string;
  }>();
  const objectRegex = /(\d+)\s+(\d+)\s+obj\b([\s\S]*?)\bendobj\b/g;
  const cmykOperatorRegex = /(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+([kK])\b/g;

  for (const objectMatch of qdfText.matchAll(objectRegex)) {
    const objectId = `${objectMatch[1]} ${objectMatch[2]}`;
    const body = objectMatch[3] ?? '';

    for (const colorMatch of body.matchAll(cmykOperatorRegex)) {
      const c = Number(colorMatch[1]);
      const m = Number(colorMatch[2]);
      const y = Number(colorMatch[3]);
      const k = Number(colorMatch[4]);
      if (![c, m, y, k].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) continue;

      const operator = colorMatch[5] as 'k' | 'K';
      const totalPercent = Math.round((c + m + y + k) * 100);
      const index = colorMatch.index ?? 0;
      const start = Math.max(0, index - 80);
      const end = Math.min(body.length, index + colorMatch[0].length + 80);
      const key = `${operator}:${c}:${m}:${y}:${k}:${objectId}`;
      samples.set(key, {
        objectId,
        operator,
        c,
        m,
        y,
        k,
        totalPercent,
        isText: isInsideTextBlock(body, index),
        context: compactContext(body.slice(start, end))
      });
    }
  }

  return [...samples.values()].sort((a, b) => b.totalPercent - a.totalPercent).slice(0, 50);
}

function isInsideTextBlock(body: string, index: number): boolean {
  const before = body.slice(0, index);
  return before.lastIndexOf('BT') > before.lastIndexOf('ET');
}

type QdfObject = {
  objectId: string;
  body: string;
};

function extractObjects(qdfText: string): QdfObject[] {
  const objects: QdfObject[] = [];
  const objectRegex = /(\d+)\s+(\d+)\s+obj\b([\s\S]*?)\bendobj\b/g;
  for (const match of qdfText.matchAll(objectRegex)) {
    objects.push({ objectId: `${match[1]} ${match[2]}`, body: match[3] ?? '' });
  }
  return objects;
}

function contextAround(body: string, index: number, length: number): string {
  const start = Math.max(0, index - 90);
  const end = Math.min(body.length, index + length + 120);
  return compactContext(body.slice(start, end));
}

function extractWhiteOverprintObjects(objects: QdfObject[]): Array<{ objectId: string; context: string }> {
  const results = new Map<string, { objectId: string; context: string }>();
  const whiteColorRegex =
    /(?:0\s+0\s+0\s+0\s+[kK]\b|1\s+[gG]\b|1\s+1\s+1\s+(?:rg|RG)\b)/g;

  for (const object of objects) {
    const hasOverprint = /\/(?:OP|op)\s+true\b|\b(?:true|1)\s+(?:OP|op)\b/.test(object.body);
    if (!hasOverprint) continue;

    whiteColorRegex.lastIndex = 0;
    const whiteMatch = whiteColorRegex.exec(object.body);
    if (!whiteMatch) continue;

    results.set(object.objectId, {
      objectId: object.objectId,
      context: contextAround(object.body, whiteMatch.index ?? 0, whiteMatch[0].length)
    });
  }

  return [...results.values()];
}

function extractTransparencyObjects(objects: QdfObject[]): Array<{ objectId: string; context: string }> {
  const transparencyRegex = /\/S\s+\/Transparency\b|\/(?:ca|CA)\s+(?:0?\.\d+|0)\b|\/SMask\b|\/BM\s+\/(?!Normal\b)[^\s/<>\[\]]+/g;
  const results = new Map<string, { objectId: string; context: string }>();

  for (const object of objects) {
    for (const match of object.body.matchAll(transparencyRegex)) {
      results.set(object.objectId, {
        objectId: object.objectId,
        context: contextAround(object.body, match.index ?? 0, match[0].length)
      });
      break;
    }
  }

  return [...results.values()];
}

function extractOptionalContentGroups(objects: QdfObject[]): Array<{ objectId: string; name: string; hidden: boolean }> {
  const namesByRef = new Map<string, string>();
  const hiddenRefs = new Set<string>();

  for (const object of objects) {
    if (/\/Type\s+\/OCG\b/.test(object.body)) {
      const nameMatch = object.body.match(/\/Name\s+(?:\(([^)]*)\)|\/([^\s/<>\[\]]+))/);
      const name = nameMatch?.[1] ?? (nameMatch?.[2] ? decodePdfName(nameMatch[2]) : `OCG ${object.objectId}`);
      namesByRef.set(object.objectId, name);
    }

    for (const offMatch of object.body.matchAll(/\/OFF\s*\[([\s\S]*?)\]/g)) {
      for (const refMatch of offMatch[1].matchAll(/(\d+)\s+(\d+)\s+R/g)) {
        hiddenRefs.add(`${refMatch[1]} ${refMatch[2]}`);
      }
    }
  }

  return [...namesByRef.entries()]
    .map(([objectId, name]) => ({ objectId, name, hidden: hiddenRefs.has(objectId) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function extractLineWidthSamples(objects: QdfObject[]): Array<{ objectId: string; widthPt: number; widthMm: number; context: string }> {
  const samples = new Map<string, { objectId: string; widthPt: number; widthMm: number; context: string }>();
  const lineWidthRegex = /(-?(?:\d+\.?\d*|\.\d+))\s+w\b/g;

  for (const object of objects) {
    for (const match of object.body.matchAll(lineWidthRegex)) {
      const widthPt = Number(match[1]);
      if (!Number.isFinite(widthPt) || widthPt < 0) continue;
      const widthMm = widthPt * 25.4 / 72;
      const key = `${object.objectId}:${widthPt}:${match.index ?? 0}`;
      samples.set(key, {
        objectId: object.objectId,
        widthPt,
        widthMm,
        context: contextAround(object.body, match.index ?? 0, match[0].length)
      });
    }
  }

  return [...samples.values()].sort((a, b) => a.widthPt - b.widthPt).slice(0, 50);
}

function extractRichBlackSamples(cmykInkSamples: ReturnType<typeof extractCmykInkSamples>) {
  return cmykInkSamples.filter((sample) => sample.k >= 0.95 && sample.c + sample.m + sample.y > 0);
}

function extractPdfXStandards(qdfText: string): string[] {
  const standards = new Set<string>();
  for (const match of qdfText.matchAll(/pdfxid:(?:GTS_)?PDFX(?:Version|Conformance)[^>(]*[)>]\s*([^<\n\r]+)/gi)) {
    const value = compactContext(match[1]).replace(/^[-:\s]+/, '');
    if (value) standards.add(value);
  }
  for (const match of qdfText.matchAll(/\/GTS_PDFX(?:Version|Conformance)\s+\(([^)]*)\)/g)) {
    const value = pdfString(match[1]);
    if (value) standards.add(value);
  }
  for (const match of qdfText.matchAll(/\bPDF\/X-?(?:1a|3|4|6)(?::?\d{4})?\b/gi)) {
    standards.add(match[0].replace('PDF/X', 'PDF/X-'));
  }
  return [...standards].sort((a, b) => a.localeCompare(b));
}

function extractOutputIntents(objects: QdfObject[]): Array<{ objectId: string; subtype?: string; outputConditionIdentifier?: string; info?: string; context: string }> {
  const intents: Array<{ objectId: string; subtype?: string; outputConditionIdentifier?: string; info?: string; context: string }> = [];
  for (const object of objects) {
    if (!/\/(?:Type\s+\/OutputIntent|OutputIntent)/.test(object.body)) continue;
    const subtype = object.body.match(/\/S\s+\/([^\s/<>\[\]]+)/)?.[1];
    const outputConditionIdentifier = pdfString(object.body.match(/\/OutputConditionIdentifier\s+\(([^)]*)\)/)?.[1]);
    const info = pdfString(object.body.match(/\/Info\s+\(([^)]*)\)/)?.[1]);
    intents.push({
      objectId: object.objectId,
      subtype,
      outputConditionIdentifier,
      info,
      context: compactContext(object.body)
    });
  }
  return intents;
}

function extractVectorBounds(objects: QdfObject[]): Array<{ objectId: string; xMm: number; yMm: number; widthMm: number; heightMm: number; context: string }> {
  const samples: Array<{ objectId: string; xMm: number; yMm: number; widthMm: number; heightMm: number; context: string }> = [];
  const rectRegex = /(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+re\b/g;
  for (const object of objects) {
    for (const match of object.body.matchAll(rectRegex)) {
      const [xPt, yPt, wPt, hPt] = match.slice(1, 5).map(Number);
      if (![xPt, yPt, wPt, hPt].every(Number.isFinite)) continue;
      samples.push({
        objectId: object.objectId,
        xMm: Math.round(xPt * 25.4 / 72 * 100) / 100,
        yMm: Math.round(yPt * 25.4 / 72 * 100) / 100,
        widthMm: Math.round(Math.abs(wPt) * 25.4 / 72 * 100) / 100,
        heightMm: Math.round(Math.abs(hPt) * 25.4 / 72 * 100) / 100,
        context: contextAround(object.body, match.index ?? 0, match[0].length)
      });
    }
  }
  return samples.slice(0, 100);
}

function extractPlacedImages(objects: QdfObject[]): Array<{ objectId: string; xMm: number; yMm: number; widthMm: number; heightMm: number; context: string }> {
  const samples: Array<{ objectId: string; xMm: number; yMm: number; widthMm: number; heightMm: number; context: string }> = [];
  const imageRegex = /q\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+cm[\s\S]{0,120}?\/[^\s/]+\s+Do/g;
  for (const object of objects) {
    for (const match of object.body.matchAll(imageRegex)) {
      const [, aRaw, bRaw, cRaw, dRaw, eRaw, fRaw] = match;
      const a = Number(aRaw);
      const b = Number(bRaw);
      const c = Number(cRaw);
      const d = Number(dRaw);
      const e = Number(eRaw);
      const f = Number(fRaw);
      if (![a, b, c, d, e, f].every(Number.isFinite)) continue;
      const widthPt = Math.hypot(a, b);
      const heightPt = Math.hypot(c, d);
      samples.push({
        objectId: object.objectId,
        xMm: Math.round(e * 25.4 / 72 * 100) / 100,
        yMm: Math.round(f * 25.4 / 72 * 100) / 100,
        widthMm: Math.round(widthPt * 25.4 / 72 * 100) / 100,
        heightMm: Math.round(heightPt * 25.4 / 72 * 100) / 100,
        context: contextAround(object.body, match.index ?? 0, match[0].length)
      });
    }
  }
  return samples.slice(0, 100);
}

function extractSpotUsages(objects: QdfObject[], spotColors: string[]): Array<{
  objectId: string;
  name: string;
  hasVectorOps: boolean;
  hasPaintOps: boolean;
  hasClosePath: boolean;
  hasOverprint: boolean;
  hasImageOps: boolean;
  minLineWidthMm?: number;
  context: string;
}> {
  const usages: Array<{
    objectId: string;
    name: string;
    hasVectorOps: boolean;
    hasPaintOps: boolean;
    hasClosePath: boolean;
    hasOverprint: boolean;
    hasImageOps: boolean;
    minLineWidthMm?: number;
    context: string;
  }> = [];

  for (const object of objects) {
    for (const name of spotColors) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s/g, '(?:#20|\\s|_)');
      const nameRegex = new RegExp(`/${escaped}\\b`);
      if (!nameRegex.test(object.body)) continue;

      const lineWidths = [...object.body.matchAll(/(-?(?:\d+\.?\d*|\.\d+))\s+w\b/g)]
        .map((match) => Number(match[1]))
        .filter((value) => Number.isFinite(value) && value >= 0)
        .map((value) => value * 25.4 / 72);

      usages.push({
        objectId: object.objectId,
        name,
        hasVectorOps: /\b(?:m|l|c|v|y|h|re)\b/.test(object.body),
        hasPaintOps: /\b(?:S|s|f|F|B|b|f\*|B\*)\b/.test(object.body),
        hasClosePath: /\bh\b|\bs\b|\bb\b/.test(object.body),
        hasOverprint: /\/(?:OP|op)\s+true\b|\b(?:true|1)\s+(?:OP|op)\b/.test(object.body),
        hasImageOps: /\/[^\s/]+\s+Do\b/.test(object.body),
        minLineWidthMm: lineWidths.length > 0 ? Math.min(...lineWidths) : undefined,
        context: compactContext(object.body)
      });
    }
  }

  return usages.slice(0, 100);
}

function extractHiddenObjects(objects: QdfObject[]): Array<{ objectId: string; reason: string; context: string }> {
  const results: Array<{ objectId: string; reason: string; context: string }> = [];
  for (const object of objects) {
    const checks: Array<[RegExp, string]> = [
      [/\/(?:ca|CA)\s+0(?:\.0+)?\b/, 'zero alpha'],
      [/\b3\s+Tr\b/, 'invisible text rendering mode'],
      [/\/F\s+\d+\b/, 'annotation/display flags']
    ];
    for (const [regex, reason] of checks) {
      const match = object.body.match(regex);
      if (!match) continue;
      results.push({
        objectId: object.objectId,
        reason,
        context: contextAround(object.body, match.index ?? 0, match[0].length)
      });
      break;
    }
  }
  return results.slice(0, 50);
}

export function extractQdfSignals(qdfText: string): {
  colorSpaces: string[];
  spotColors: string[];
  rgbObjects: Array<{ objectId: string; context: string }>;
  cmykInkSamples: Array<{
    objectId: string;
    operator: 'k' | 'K';
    c: number;
    m: number;
    y: number;
    k: number;
    totalPercent: number;
    isText: boolean;
    context: string;
  }>;
  pdfXStandards: string[];
  outputIntents: Array<{ objectId: string; subtype?: string; outputConditionIdentifier?: string; info?: string; context: string }>;
  vectorBounds: Array<{ objectId: string; xMm: number; yMm: number; widthMm: number; heightMm: number; context: string }>;
  placedImages: Array<{ objectId: string; xMm: number; yMm: number; widthMm: number; heightMm: number; context: string }>;
  spotUsages: Array<{
    objectId: string;
    name: string;
    hasVectorOps: boolean;
    hasPaintOps: boolean;
    hasClosePath: boolean;
    hasOverprint: boolean;
    hasImageOps: boolean;
    minLineWidthMm?: number;
    context: string;
  }>;
  hiddenObjects: Array<{ objectId: string; reason: string; context: string }>;
  whiteOverprintObjects: Array<{ objectId: string; context: string }>;
  transparencyObjects: Array<{ objectId: string; context: string }>;
  optionalContentGroups: Array<{ objectId: string; name: string; hidden: boolean }>;
  lineWidthSamples: Array<{ objectId: string; widthPt: number; widthMm: number; context: string }>;
  richBlackSamples: Array<{
    objectId: string;
    operator: 'k' | 'K';
    c: number;
    m: number;
    y: number;
    k: number;
    totalPercent: number;
    isText: boolean;
    context: string;
  }>;
  hasRgb: boolean;
  hasCmyk: boolean;
  hasDeviceN: boolean;
  hasSeparation: boolean;
  hasTransparency: boolean;
  hasOutputIntent: boolean;
} {
  const objects = extractObjects(qdfText);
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
  const cmykInkSamples = extractCmykInkSamples(qdfText);
  const transparencyObjects = extractTransparencyObjects(objects);
  const outputIntents = extractOutputIntents(objects);

  return {
    colorSpaces,
    spotColors: visibleSpotColors,
    rgbObjects: extractRgbObjects(qdfText),
    cmykInkSamples,
    pdfXStandards: extractPdfXStandards(qdfText),
    outputIntents,
    vectorBounds: extractVectorBounds(objects),
    placedImages: extractPlacedImages(objects),
    spotUsages: extractSpotUsages(objects, visibleSpotColors),
    hiddenObjects: extractHiddenObjects(objects),
    whiteOverprintObjects: extractWhiteOverprintObjects(objects),
    transparencyObjects,
    optionalContentGroups: extractOptionalContentGroups(objects),
    lineWidthSamples: extractLineWidthSamples(objects),
    richBlackSamples: extractRichBlackSamples(cmykInkSamples),
    hasRgb: colorSpaces.includes('DeviceRGB'),
    hasCmyk: colorSpaces.includes('DeviceCMYK'),
    hasDeviceN: colorSpaces.includes('DeviceN'),
    hasSeparation: colorSpaces.includes('Separation'),
    hasTransparency: transparencyObjects.length > 0,
    hasOutputIntent: outputIntents.length > 0
  };
}

export async function readQdfSignals(filePath: string): Promise<ReturnType<typeof extractQdfSignals>> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'prepress-qdf-'));
  const outputPath = path.join(dir, 'output.qdf.pdf');
  try {
    await execa('qpdf', ['--qdf', '--object-streams=disable', filePath, outputPath], { timeout: config.pdfToolTimeoutMs });
    const qdfText = await fs.readFile(outputPath, 'latin1');
    return extractQdfSignals(qdfText);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
