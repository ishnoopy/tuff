import {
  addDays as addDaysToDate,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
} from "date-fns";

/** The device's calendar date as "YYYY-MM-DD". */
export function localDateOf(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function addDays(localDate: string, days: number): string {
  return localDateOf(addDaysToDate(parseISO(localDate), days));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}

/** "Today", "Yesterday", "Tomorrow", else "Mon, Dec 21". */
export function dayTitle(localDate: string, today: string): string {
  switch (daysBetween(today, localDate)) {
    case 0:
      return "Today";
    case -1:
      return "Yesterday";
    case 1:
      return "Tomorrow";
    default:
      return format(parseISO(localDate), "EEE, MMM d");
  }
}

/** True for a real calendar day in "YYYY-MM-DD" form. */
export function isLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseISO(value);
  return isValid(date) && localDateOf(date) === value;
}
