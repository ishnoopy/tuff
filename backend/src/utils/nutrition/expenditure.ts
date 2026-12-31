import type { Meal } from "../../models/food-log.model.js";
import { addDays, daysBetween } from "./dates.js";
import { KCAL_PER_KG } from "./targets.js";

// Works out what the user really burns from what they ate and how their weight moved. Pure.

/** Less than this share of the day's target reads as a day not fully logged. */
const COMPLETE_SHARE = 0.6;
/** A meal is usual when it was logged on this many of the last days with entries. */
const USUAL_DAYS = 5;
const USUAL_WINDOW = 7;
const MAIN_MEALS: Meal[] = ["breakfast", "lunch", "dinner"];

const WINDOW_DAYS = 21;
const WEEK = 7;
const MIN_COMPLETE_DAYS = 4;
/** Half the distance to the measured value a week, so one odd week cannot decide. */
const WEEKLY_GAIN = 0.5;
const MAX_STEP_KCAL = 150;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** One day with entries. */
export interface DayIntake {
  localDate: string;
  kcal: number;
  proteinG: number;
  meals: Set<Meal>;
}

export interface JudgedDay extends DayIntake {
  isComplete: boolean;
  /** The user said so themselves, either way. */
  isAnswered: boolean;
}

/** True when a meal the user normally logs has nothing in it that day. `earlier` is newest last. */
function missesUsualMeal(day: DayIntake, earlier: DayIntake[]): boolean {
  const recent = earlier.slice(-USUAL_WINDOW);
  return MAIN_MEALS.some(
    (meal) =>
      !day.meals.has(meal) &&
      recent.filter(({ meals }) => meals.has(meal)).length >= USUAL_DAYS,
  );
}

/**
 * Decides which past days were fully logged. Only those may count as intake:
 * a forgotten dinner read as a small day would pull the target down.
 * The user's own answer wins, then a missing usual meal, then the share of that day's target.
 * Expects days oldest first and none from today on, because today is never complete.
 */
export function judgeDays(
  days: DayIntake[],
  answers: Map<string, boolean>,
  targetKcalOn: (localDate: string) => number,
): JudgedDay[] {
  return days.map((day, index) => {
    const answer = answers.get(day.localDate);
    return {
      ...day,
      isAnswered: answer !== undefined,
      isComplete:
        answer ??
        (!missesUsualMeal(day, days.slice(0, index)) &&
          day.kcal >= COMPLETE_SHARE * targetKcalOn(day.localDate)),
    };
  });
}

/** Why the estimate stays where it is. */
export type HoldReason = "few_days" | "no_weigh_in" | "gaps";

export interface WeeklyUpdate {
  /** Null when there is enough to go on. */
  holdReason: HoldReason | null;
  /** How far the data is trusted: 0 in the first week, 1 from the third. */
  trust: number;
  kcal: number;
}

interface WeeklyUpdateInput {
  /** The Monday that closes the week. */
  monday: string;
  /** First weigh-in of the unbroken stretch, at least 7 days before `monday`. */
  start: string;
  previousKcal: number;
  days: JudgedDay[];
  trendOn: (localDate: string) => number;
  weighInDates: string[];
}

/**
 * One weekly step of the daily burn estimate, toward what the last three weeks measured.
 * 1. Average the complete days of the window.
 * 2. Add back the energy of the weight lost, or take off that of the weight gained.
 * 3. Move part of the way there, at most 150 kcal.
 */
export function weeklyUpdate({
  monday,
  start,
  previousKcal,
  days,
  trendOn,
  weighInDates,
}: WeeklyUpdateInput): WeeklyUpdate {
  const age = daysBetween(start, monday);
  const windowDays = Math.min(WINDOW_DAYS, age);
  const trust = clamp((age - WEEK) / (WINDOW_DAYS - WEEK), 0, 1);

  const completeSince = (from: string) =>
    days.filter(
      ({ localDate, isComplete }) =>
        isComplete && localDate >= from && localDate < monday,
    );
  const windowStart = addDays(monday, -windowDays);
  const complete = completeSince(windowStart);

  const holdReason =
    completeSince(addDays(monday, -WEEK)).length < MIN_COMPLETE_DAYS
      ? "few_days"
      : !weighInDates.some(
            (date) => date > addDays(monday, -WEEK) && date <= monday,
          )
        ? "no_weigh_in"
        : complete.length < windowDays / 2
          ? "gaps"
          : null;
  if (holdReason) return { holdReason, trust, kcal: previousKcal };

  const mean =
    complete.reduce((sum, { kcal }) => sum + kcal, 0) / complete.length;
  const weightChange = trendOn(monday) - trendOn(windowStart);
  const measured = mean - (weightChange * KCAL_PER_KG) / windowDays;
  const step = clamp(
    WEEKLY_GAIN * trust * (measured - previousKcal),
    -MAX_STEP_KCAL,
    MAX_STEP_KCAL,
  );
  return { holdReason, trust, kcal: Math.floor(previousKcal + step + 0.5) };
}
