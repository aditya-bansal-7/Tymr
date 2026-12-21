/** Shared display formatters for timer, date and duration values. */

export const formatClock = (ms: number): string => {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.ceil(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};

export const formatMinutes = (minutes: number | null | undefined): string => {
  if (!minutes || minutes <= 0) return '0m';
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
};

/** Compact human duration from milliseconds (e.g. "42s", "12m", "1h 5m"). */
export const formatDurationMs = (ms: number): string => {
  const safe = Math.max(0, ms);
  if (safe < 60_000) {
    const seconds = Math.round(safe / 1000);
    return `${seconds}s`;
  }
  const totalMinutes = Math.round(safe / 60_000);
  return formatMinutes(totalMinutes);
};

const pad = (value: number): string => String(value).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (never UTC-shifted). */
export const toLocalDateString = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayDateString = (): string => toLocalDateString();

const parseLocalDate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDateLabel = (value: string | null | undefined): string => {
  if (!value) return '';
  const date = parseLocalDate(value);
  if (!date) return value;
  const today = parseLocalDate(todayDateString());
  if (today) {
    const diffDays = Math.round(
      (date.getTime() - today.getTime()) / 86_400_000,
    );
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === -1) return 'Yesterday';
  }
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
};

export const isOverdue = (value: string | null | undefined): boolean => {
  if (!value) return false;
  return value < todayDateString();
};

export const formatCompletedAt = (value: string | null | undefined): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
};
