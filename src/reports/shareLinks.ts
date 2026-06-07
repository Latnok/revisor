import crypto from 'node:crypto';
import { config } from '../config.js';

export function createShareToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function reportExpiresAt(now = new Date()): Date {
  return new Date(now.getTime() + config.reportRetentionDays * 24 * 60 * 60 * 1000);
}
