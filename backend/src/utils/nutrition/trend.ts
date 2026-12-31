import { addDays, daysBetween } from "./dates.js";

export interface WeighIn {
  localDate: string;
  weightKg: number;
}

export interface TrendDay {
  localDate: string;
  trendKg: number;
}

const SMOOTHING = 0.1;
/** This many empty days between two weigh-ins and the line between them would be a guess, so the trend restarts. */
const RESTART_AFTER_EMPTY_DAYS = 14;

/**
 * Smooths weigh-ins into one trend value per calendar day, first to last weigh-in.
 * 1. Fill each missed day on a straight line between the weigh-ins around it.
 * 2. Move the trend a tenth of the way toward each day's weight.
 * Expects weigh-ins oldest first, one per date. A long gap has no days in the result.
 */
export function dailyTrend(weighIns: WeighIn[]): TrendDay[] {
  const days: TrendDay[] = [];
  let trendKg = 0;

  weighIns.forEach((weighIn, index) => {
    const previous = weighIns[index - 1];
    const gap = previous
      ? daysBetween(previous.localDate, weighIn.localDate)
      : 0;

    if (!previous || gap - 1 >= RESTART_AFTER_EMPTY_DAYS) {
      trendKg = weighIn.weightKg;
      days.push({ localDate: weighIn.localDate, trendKg });
      return;
    }
    for (let day = 1; day <= gap; day++) {
      const filled =
        previous.weightKg +
        ((weighIn.weightKg - previous.weightKg) * day) / gap;
      trendKg += SMOOTHING * (filled - trendKg);
      days.push({ localDate: addDays(previous.localDate, day), trendKg });
    }
  });
  return days;
}

/** The trend on a date: that day's value, or the last one before it. Null before the first weigh-in. */
export function trendOn(days: TrendDay[], localDate: string): number | null {
  return days.findLast((day) => day.localDate <= localDate)?.trendKg ?? null;
}

/** First day of the unbroken stretch the latest trend belongs to. */
export function trendStart(days: TrendDay[]): string | null {
  const start = days.findLastIndex(
    (day, index) =>
      index === 0 ||
      daysBetween(days[index - 1].localDate, day.localDate) > 1,
  );
  return days[start]?.localDate ?? null;
}
