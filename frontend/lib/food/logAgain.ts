import { carryAmount } from "@/lib/food/amounts";
import { daysBetween } from "@/lib/food/dates";
import type { Amount, Food, FoodLog, Meal } from "@/lib/food/types";

const HALF_LIFE_DAYS = 14;
const SAME_MEAL_WEIGHT = 4;
const MIN_RANK = 0.05;

/** Name of a quick add the user left unnamed. It cannot be told apart from others, so it is never offered again. */
export const UNNAMED_QUICK_ADD = "Quick add";

/** A food with the amount a tap on `+` logs. */
export interface FoodWithAmount {
  food: Food;
  amount: Amount;
}

/** Groups entries of the same food. Null for unnamed quick adds. */
function keyOf(entry: FoodLog): string | null {
  if (entry.itemType === "food" && entry.foodId) return `food:${entry.foodId}`;
  if (entry.itemType === "recipe" && entry.recipeId) {
    return `recipe:${entry.recipeId}`;
  }
  if (entry.name === UNNAMED_QUICK_ADD) return null;
  return `quick:${entry.name.toLowerCase()}`;
}

/** Rebuilds a food from what an entry remembers, for when the food itself is gone or not loaded. */
export function foodFromEntry(entry: FoodLog): Food {
  const knownUnit =
    entry.grams !== null && entry.unitLabel !== "g"
      ? [{ label: entry.unitLabel, grams: entry.grams / entry.quantity }]
      : [];
  return {
    key: keyOf(entry) ?? `entry:${entry.clientId}`,
    itemType: entry.itemType,
    id: entry.foodId ?? entry.recipeId,
    source: entry.itemType === "food" ? "custom" : entry.itemType,
    name: entry.name,
    brand: entry.brand,
    aliases: [],
    perHundred: entry.perHundred,
    perServing: entry.perServing,
    servings: knownUnit,
    ediblePct: 100,
    isEstimate: entry.isEstimate,
  };
}

/**
 * Foods worth offering again, best first. Each log counts less as it ages, and four
 * times as much when it was the same meal, so oats lead at breakfast even when rice is eaten twice a day.
 * The amount is the last one used in this meal, else the last one anywhere.
 */
export function rankLogAgain(
  entries: FoodLog[],
  meal: Meal,
  today: string,
  knownFoods: Map<string, Food>,
): FoodWithAmount[] {
  const groups = new Map<string, { rank: number; logs: FoodLog[] }>();
  for (const entry of entries) {
    const age = daysBetween(entry.localDate, today);
    const key = keyOf(entry);
    if (age < 0 || !key) continue;

    const group = groups.get(key) ?? { rank: 0, logs: [] };
    group.rank +=
      (entry.meal === meal ? SAME_MEAL_WEIGHT : 1) *
      0.5 ** (age / HALF_LIFE_DAYS);
    group.logs.push(entry);
    groups.set(key, group);
  }

  return [...groups]
    .filter(([, { rank }]) => rank >= MIN_RANK)
    .sort(([, a], [, b]) => b.rank - a.rank)
    .map(([key, { logs }]) => {
      const newestFirst = logs.sort((a, b) =>
        b.loggedAt.localeCompare(a.loggedAt),
      );
      const last =
        newestFirst.find((entry) => entry.meal === meal) ?? newestFirst[0];
      const food = knownFoods.get(key) ?? foodFromEntry(last);
      return { food, amount: carryAmount(food, last) };
    });
}
