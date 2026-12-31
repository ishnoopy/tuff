import { addDays, localDateOf } from "@/lib/food/dates";
import {
  type DayAnswer,
  type FoodLog,
  type Meal,
  MEALS,
} from "@/lib/food/types";

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

const MAIN_MEALS: Meal[] = ["breakfast", "lunch", "dinner"];

const SAME_MEAL_MS = 30 * 60 * 1000;
/** A meal is usual when it was logged on this many of the last days with entries. */
const USUAL_DAYS = 5;
const USUAL_WINDOW = 7;

function mealByClock(now: Date): Meal {
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < 4 * 60) return "snack";
  if (minutes < 10 * 60 + 30) return "breakfast";
  if (minutes < 15 * 60) return "lunch";
  if (minutes < 17 * 60 + 30) return "snack";
  return "dinner";
}

/**
 * The meal a new entry goes to when the user has not picked one.
 * Today: the meal still being logged, else the clock. Another day: its first empty main meal.
 */
export function pickMeal(entries: FoodLog[], localDate: string, now: Date): Meal {
  const onDay = entries.filter((entry) => entry.localDate === localDate);

  if (localDate !== localDateOf(now)) {
    return (
      MAIN_MEALS.find((meal) => !onDay.some((entry) => entry.meal === meal)) ??
      "snack"
    );
  }

  const latest = onDay.reduce<FoodLog | null>(
    (newest, entry) =>
      !newest || entry.loggedAt > newest.loggedAt ? entry : newest,
    null,
  );
  const isRecent =
    latest !== null &&
    now.getTime() - new Date(latest.loggedAt).getTime() <= SAME_MEAL_MS;
  return isRecent ? latest.meal : mealByClock(now);
}

/** Entries of one meal, oldest first. */
export function mealEntries<T extends FoodLog>(
  entries: T[],
  localDate: string,
  meal: Meal,
): T[] {
  return entries
    .filter((entry) => entry.localDate === localDate && entry.meal === meal)
    .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
}

/**
 * The main meal yesterday is missing, if it is worth asking about.
 * Null when yesterday was not tracked at all, was already answered, or skips that meal often.
 */
export function missingMealYesterday(
  entries: FoodLog[],
  answers: DayAnswer[],
  today: string,
): Meal | null {
  const yesterday = addDays(today, -1);
  if (answers.some((answer) => answer.localDate === yesterday)) return null;

  const mealsByDay = new Map<string, Set<Meal>>();
  for (const { localDate, meal } of entries) {
    if (localDate > yesterday) continue;
    mealsByDay.set(localDate, (mealsByDay.get(localDate) ?? new Set()).add(meal));
  }

  const logged = mealsByDay.get(yesterday);
  if (!logged) return null;

  const earlierDays = [...mealsByDay.keys()]
    .filter((date) => date < yesterday)
    .sort()
    .slice(-USUAL_WINDOW);
  return (
    MEALS.find(
      (meal) =>
        meal !== "snack" &&
        !logged.has(meal) &&
        earlierDays.filter((date) => mealsByDay.get(date)?.has(meal)).length >=
          USUAL_DAYS,
    ) ?? null
  );
}
