import { amountIn, GRAMS, SERVING } from "@/lib/food/amounts";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { macrosFor } from "@/lib/food/macros";
import { quickFood } from "@/lib/food/quickFood";
import { sameWords, searchFoods, toWords } from "@/lib/food/search";
import type { Amount, Food, Macros } from "@/lib/food/types";

/** One food the model read or saw. Mirrors `DraftItem` in the backend's `nutrition-ai.service.ts`. */
export interface DraftItem {
  name: string;
  /** What to look for in the food tables, most specific first. */
  searchNames: string[];
  grams: number;
  quantity: number;
  unit: string;
  confidence: "low" | "medium" | "high";
  /** The model's own guess, for when no food matches. */
  perHundred: Macros | null;
}

/** One line of a draft. `food` is null when nothing matched and there is no estimate either. */
export interface DraftRow {
  id: number;
  name: string;
  food: Food | null;
  amount: Amount;
  confidence: DraftItem["confidence"];
}

/**
 * True when text reads like a meal, not a search: a comma, or two amounts. "rice 150" is a search.
 * The comma in "1,5" is a decimal, so one between two digits does not count.
 */
export const isMealText = (text: string) =>
  /(?:\D,|,\s*\D)\s*\S/.test(text) || (text.match(/\d+(?:[.,]\d+)?/g) ?? []).length >= 2;

/**
 * The user's own food for an item: the same name, or one that starts with it.
 * Stricter than search, or their "Rice bowl with egg" would answer for plain rice.
 */
function findMine(item: DraftItem, mine: Food[]): Food | undefined {
  const names = [item.name, ...item.searchNames].map(toWords);
  const itemName = names[0].join(" ");
  return (
    mine.find((food) =>
      names.some((words) => sameWords(words, toWords(food.name))),
    ) ??
    mine.find((food) => toWords(food.name).join(" ").startsWith(`${itemName} `))
  );
}

/** True when a food's calories and protein are close to what the model expected. */
function isNear({ perHundred }: Food, expected: Macros): boolean {
  if (!perHundred) return false;
  const { kcal, proteinG } = expected;
  return (
    Math.abs(perHundred.kcal - kcal) <= Math.max(15, kcal * 0.15) &&
    Math.abs(perHundred.proteinG - proteinG) <= Math.max(2, proteinG * 0.2)
  );
}

/**
 * The first search result close to the model's own estimate, else the first result.
 * Names alone are not enough: "chicken breast grilled" finds the one with sauce and skin first.
 */
function findInTables(item: DraftItem, table: Food[]): Food | undefined {
  const { perHundred } = item;
  const results = [...item.searchNames, item.name].flatMap((name) =>
    searchFoods(name, [table]),
  );
  return (
    (perHundred && results.find((food) => isNear(food, perHundred))) ||
    results[0]
  );
}

const estimateFor = (item: DraftItem): Food | null =>
  item.perHundred && {
    key: `estimate:${item.name.toLowerCase()}`,
    itemType: "quick",
    source: "estimate",
    name: item.name,
    aliases: [],
    perHundred: item.perHundred,
    servings: [],
    ediblePct: 100,
    isEstimate: true,
  };

/** Uses the food's own measure for "1 cup", because its weight is known and the model's is a guess. */
export function draftAmount(
  food: Food,
  { grams, quantity, unit }: Pick<DraftItem, "grams" | "quantity" | "unit">,
): Amount {
  if (food.perServing) return amountIn(food, quantity, SERVING);
  const [unitWord] = toWords(unit).map((word) => word.replace(/s$/, ""));
  const serving =
    unitWord &&
    unitWord !== GRAMS &&
    food.servings.find(({ label }) => toWords(label)[0]?.startsWith(unitWord));
  return serving
    ? amountIn(food, quantity, serving.label)
    : amountIn(food, grams, GRAMS);
}

/** Finds a food for each item: the user's own first, then the tables, then the model's estimate. */
export function matchDraft(
  items: DraftItem[],
  mine: Food[],
  table: Food[],
): DraftRow[] {
  return items.map((item, id) => {
    const food =
      findMine(item, mine) ?? findInTables(item, table) ?? estimateFor(item);
    return {
      id,
      name: item.name,
      food,
      amount: food
        ? draftAmount(food, item)
        : { quantity: item.grams, unitLabel: GRAMS, grams: item.grams },
      confidence: item.confidence,
    };
  });
}

/** What the draft logs. An estimate has no food behind it, so it goes in as a quick add. */
export const toLog = (rows: DraftRow[]): FoodWithAmount[] =>
  rows.flatMap(({ food, amount }) => {
    if (!food) return [];
    if (food.source !== "estimate") return [{ food, amount }];
    const estimate = {
      ...quickFood(food.name, macrosFor(food, amount)),
      isEstimate: true,
    };
    return [{ food: estimate, amount: amountIn(estimate, 1, SERVING) }];
  });
