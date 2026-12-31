import { FOOD_SYNONYMS } from "@/lib/food/synonyms";
import type { Food, FoodSource } from "@/lib/food/types";

const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 25;

/** On an equal match the local table comes first, then USDA's newest measurements. */
const SOURCE_ORDER: Partial<Record<FoodSource, number>> = {
  usda_foundation: 1,
  usda_sr_legacy: 2,
  usda_fndds: 2,
};
const orderOf = ({ source }: Food) => SOURCE_ORDER[source] ?? 0;

/** Words USDA files foods under: "Fish, salmon, raw" is a salmon before "Salmon salad" is. */
const HEADINGS = new Set([
  "beverages",
  "cereals",
  "crustaceans",
  "fish",
  "mollusks",
  "nuts",
  "oil",
  "seeds",
  "spices",
  "sweeteners",
]);

/** The words a name can be said to start with. */
const firstWordsOf = (nameWords: string[]) =>
  nameWords.slice(0, HEADINGS.has(nameWords[0]) ? 2 : 1);

/** What the food is, before its details: "banana" in "Banana, lakatan", "salmon" in "Fish, salmon, raw". */
function subjectOf(name: string): string[] {
  const [first = [], second] = name.split(",").map(toWords);
  return second && HEADINGS.has(first.join(" ")) ? second : first;
}

/** "Oil, coconut" and "coconut oil" are the same name. */
export const sameWords = (a: string[], b: string[]) =>
  a.length === b.length &&
  [...a].sort().join(" ") === [...b].sort().join(" ");

/** Splits text into plain lower-case words: "Niña's Café" is "nina", "s", "cafe". */
export function toWords(text: string): string[] {
  return (
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? []
  );
}

interface IndexedFood {
  food: Food;
  nameWords: string[];
  subject: string[];
  allWords: string[];
  /** First word of each alias: "Saging, lakatan" is a banana before "Ubod ng saging" is. */
  aliasFirstWords: string[];
}

// Built once per list. The table is some 14,000 foods and the same array for the whole session.
const indexes = new WeakMap<Food[], IndexedFood[]>();

function indexOf(foods: Food[]): IndexedFood[] {
  let index = indexes.get(foods);
  if (!index) {
    index = foods.map((food) => {
      const nameWords = toWords(food.name);
      return {
        food,
        nameWords,
        subject: subjectOf(food.name),
        allWords: [
          ...nameWords,
          ...toWords(food.aliases.join(" ")),
          ...toWords(food.brand ?? ""),
        ],
        aliasFirstWords: food.aliases.flatMap((alias) =>
          toWords(alias).slice(0, 1),
        ),
      };
    });
    indexes.set(foods, index);
  }
  return index;
}

/** The ways one typed word can match: as typed, without a plural s, or through a synonym phrase. */
function alternativesFor(word: string): string[][] {
  const singular = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
  const synonyms = FOOD_SYNONYMS[word] ?? FOOD_SYNONYMS[singular] ?? [];
  return [[word], [singular], ...synonyms.map(toWords)];
}

const matches = (alternatives: string[][], words: string[]) =>
  alternatives.some((phrase) =>
    phrase.every((part) => words.some((word) => word.startsWith(part))),
  );

const startsWith = (alternatives: string[][], firstWords: string[]) =>
  alternatives.some(([part]) =>
    firstWords.some((word) => word.startsWith(part)),
  );

/** 5 exact name in any order, 4 exactly what the food is, 3 name starts with the first word, 2 an alias does, 1 all words in the name, 0 anywhere else. Null: no match. */
function scoreOf(
  { nameWords, subject, allWords, aliasFirstWords }: IndexedFood,
  queryWords: string[],
  alternatives: string[][][],
): number | null {
  if (!alternatives.every((options) => matches(options, allWords))) return null;
  if (sameWords(nameWords, queryWords)) return 5;
  if (sameWords(subject, queryWords)) return 4;
  if (startsWith(alternatives[0], firstWordsOf(nameWords))) return 3;
  if (startsWith(alternatives[0], aliasFirstWords)) return 2;
  return alternatives.every((options) => matches(options, nameWords)) ? 1 : 0;
}

/**
 * Finds foods on the device. Lists are searched in the order given, so the user's own come first.
 * USDA repeats names across its datasets; only the best of each is kept.
 * Inside a list: better match, then PhilFCT before USDA, then foods with a household serving, then the shorter name.
 */
export function searchFoods(query: string, lists: Food[][]): Food[] {
  const queryWords = toWords(query);
  if (queryWords.join("").length < MIN_QUERY_LENGTH) return [];
  const alternatives = queryWords.map(alternativesFor);

  const found = new Map<string, Food>();
  const usdaNames = new Set<string>();
  for (const foods of lists) {
    indexOf(foods)
      .flatMap((indexed) => {
        const score = scoreOf(indexed, queryWords, alternatives);
        return score === null ? [] : [{ ...indexed, score }];
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          orderOf(a.food) - orderOf(b.food) ||
          Number(b.food.servings.length > 0) -
            Number(a.food.servings.length > 0) ||
          a.nameWords.length - b.nameWords.length ||
          a.food.name.localeCompare(b.food.name),
      )
      .forEach(({ food }) => {
        if (found.has(food.key)) return;
        if (food.source.startsWith("usda")) {
          const name = food.name.toLowerCase();
          if (usdaNames.has(name)) return;
          usdaNames.add(name);
        }
        found.set(food.key, food);
      });
    if (found.size >= MAX_RESULTS) break;
  }
  return [...found.values()].slice(0, MAX_RESULTS);
}
