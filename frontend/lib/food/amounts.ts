import type { Amount, Food } from "@/lib/food/types";

export const GRAMS = "g";
/** Unit of a food whose weight is unknown: a quick add or a recipe portion. */
export const SERVING = "serving";

/** Up to this, a bare number means servings; above it, grams. Nobody weighs out 2 g of rice. */
const MAX_BARE_SERVINGS = 10;

/** Reads what a decimal pad types: comma or dot, anything else ignored. Null when there is no number. */
export function parseNumber(text: string): number | null {
  const cleaned = text.replace(",", ".").replace(/[^\d.]/g, "");
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** An amount in one of the food's units. An unknown unit falls back to grams. */
export function amountIn(
  food: Food,
  quantity: number,
  unitLabel: string,
): Amount {
  if (food.perServing) return { quantity, unitLabel: SERVING, grams: null };

  const serving = food.servings.find(({ label }) => label === unitLabel);
  if (!serving) return { quantity, unitLabel: GRAMS, grams: quantity };
  return {
    quantity,
    unitLabel,
    grams: Math.round(quantity * serving.grams * 10) / 10,
  };
}

/** What a food logs the first time: one serving, else 100 g. */
export function firstAmount(food: Food): Amount {
  if (food.perServing) return amountIn(food, 1, SERVING);
  const [serving] = food.servings;
  return serving ? amountIn(food, 1, serving.label) : amountIn(food, 100, GRAMS);
}

/**
 * The same amount again, in the food as it is now. A recipe's serving weighs something
 * else after a new batch, and may be gone altogether.
 */
export function carryAmount(food: Food, last: Amount): Amount {
  const hasUnit = food.perServing
    ? last.unitLabel === SERVING
    : last.unitLabel === GRAMS ||
      food.servings.some(({ label }) => label === last.unitLabel);
  if (hasUnit) return amountIn(food, last.quantity, last.unitLabel);
  if (food.perHundred && last.grams) return amountIn(food, last.grams, GRAMS);
  return firstAmount(food);
}

export interface TypedAmount {
  value: number;
  /** True when a "g" or "ml" followed the number. */
  isWeight: boolean;
}

/** Splits "rice 150" or "milk 250 ml" into the words to search and the amount at the end. */
export function splitQuery(query: string): {
  words: string;
  typed: TypedAmount | null;
} {
  const match = query
    .trim()
    .match(/^(.*\S)\s+(\d+(?:[.,]\d+)?)\s*(g|gr|grams?|ml)?$/i);
  const value = match ? parseNumber(match[2]) : null;
  if (!match || !value) return { words: query.trim(), typed: null };
  return { words: match[1], typed: { value, isWeight: Boolean(match[3]) } };
}

/** Applies a typed amount to a food: "rice 1.5" is 1.5 cups, "rice 150" is 150 g. */
export function amountFromTyped(food: Food, typed: TypedAmount): Amount {
  if (food.perServing) return amountIn(food, typed.value, SERVING);
  const [serving] = food.servings;
  const meansServings =
    serving && !typed.isWeight && typed.value <= MAX_BARE_SERVINGS;
  return amountIn(food, typed.value, meansServings ? serving.label : GRAMS);
}
