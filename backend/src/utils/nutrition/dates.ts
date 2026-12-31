// Local dates are "YYYY-MM-DD" strings from the user's own calendar. All maths runs in UTC,
// so the server's timezone can never shift a day.

const DAY_MS = 24 * 60 * 60 * 1000;

const toUtcMs = (localDate: string) => Date.parse(`${localDate}T00:00:00Z`);
const fromUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** True for a real calendar day in "YYYY-MM-DD" form; false for 2026-02-30. */
export function isLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toUtcMs(value);
  return !Number.isNaN(ms) && fromUtcMs(ms) === value;
}

/** Moves a local date by whole days. */
export function addDays(localDate: string, days: number): string {
  return fromUtcMs(toUtcMs(localDate) + days * DAY_MS);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

/** The Monday on or before a local date. */
export function weekStart(localDate: string): string {
  const weekday = new Date(toUtcMs(localDate)).getUTCDay();
  return addDays(localDate, -((weekday + 6) % 7));
}
