import crypto from 'node:crypto';
import { config } from '../config.js';

export function createShareToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function clampReportRetentionDays(value: unknown, fallback = config.reportRetentionDays): number {
  const fallbackDays = Math.min(7, Math.max(1, Math.round(Number(fallback) || 3)));
  const days = Number(value);
  if (!Number.isFinite(days)) return fallbackDays;
  return Math.min(7, Math.max(1, Math.round(days)));
}

export function reportExpiresAt(retentionDays = config.reportRetentionDays, now = new Date()): Date {
  return new Date(now.getTime() + clampReportRetentionDays(retentionDays) * 24 * 60 * 60 * 1000);
}
