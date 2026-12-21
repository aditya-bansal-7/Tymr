/**
 * Session timestamps are stored as text. Older rows may contain either epoch
 * milliseconds ("1730000000000") or ISO strings, so parsing accepts both.
 */
export function parseEpoch(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (/^-?\d+(\.\d+)?$/.test(value)) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export type Clock = () => number;

export const systemClock: Clock = () => Date.now();
