import mongoose from "mongoose";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { FoodSource, IServing } from "../models/food.model.js";
import { roundTo } from "../utils/nutrition/macros.js";
import {
  type MappedFood,
  readImportOptions,
  runFoodImport,
} from "./food-import.js";

const MAX_SERVINGS = 3;
const MAX_LABEL_LENGTH = 40;

/** A tenth of SR Legacy that would only crowd the search results. */
const SKIPPED_CATEGORIES = new Set([
  "Baby Foods",
  "American Indian/Alaska Native Foods",
]);

const SOURCES: Record<string, FoodSource> = {
  Foundation: "usda_foundation",
  "SR Legacy": "usda_sr_legacy",
  "Survey (FNDDS)": "usda_fndds",
};

const portionSchema = z.object({
  gramWeight: z.number(),
  sequenceNumber: z.number().nullish(),
  amount: z.number().nullish(),
  modifier: z.string().nullish(),
  measureUnit: z.object({ name: z.string() }).nullish(),
  portionDescription: z.string().nullish(),
});

const usdaFoodSchema = z.object({
  fdcId: z.number(),
  dataType: z.string(),
  description: z.string(),
  ndbNumber: z.union([z.number(), z.string()]).nullish(),
  foodCode: z.union([z.number(), z.string()]).nullish(),
  foodCategory: z.object({ description: z.string() }).nullish(),
  wweiaFoodCategory: z
    .object({ wweiaFoodCategoryDescription: z.string() })
    .nullish(),
  foodNutrients: z
    .array(
      z.object({
        amount: z.number().nullish(),
        nutrient: z.object({ id: z.number() }),
      }),
    )
    .default([]),
  foodPortions: z.array(portionSchema).default([]),
});

type Portion = z.infer<typeof portionSchema>;

/** Nutrient ids in order of preference. Energy also comes in kJ as 1062, which must never be read as kcal. */
const NUTRIENT_IDS = {
  kcal: [1008, 2047, 2048],
  protein: [1003],
  fat: [1004, 1085],
  carbs: [1005, 1050],
  fiber: [1079, 2033],
};

/** Removes USDA's own shorthand: "NFS" is "not further specified", "NS as to" is "not specified". */
export function cleanText(text: string): string {
  return text
    .replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, "")
    .replace(/,? NFS\b/g, "")
    .replace(/\bNS as to\b/g, "any")
    .trim();
}

/** How a portion reads in its dataset, or null when it says nothing usable. */
function describePortion(portion: Portion): string | null {
  if (portion.portionDescription) {
    const text = portion.portionDescription.trim();
    return /^(quantity not specified|guideline amount)/i.test(text)
      ? null
      : text;
  }

  const unit = portion.measureUnit?.name;
  const amount = portion.amount ?? 1;
  if (unit === "RACC") return `${amount} serving`;
  if (!unit || unit === "undetermined") {
    return portion.modifier ? `${amount} ${portion.modifier}` : null;
  }
  return [`${amount} ${unit}`, portion.modifier].filter(Boolean).join(", ");
}

/** Turns portions into the weight of one unit: "2 tablespoon" at 33.9 g becomes a 17 g tablespoon. */
export function mapPortions(portions: Portion[]): IServing[] {
  const servings = new Map<string, IServing>();
  const inOrder = [...portions].sort(
    (a, b) => (a.sequenceNumber ?? 0) - (b.sequenceNumber ?? 0),
  );
  for (const portion of inOrder) {
    const [, count, unit] =
      describePortion(portion)?.match(/^(\d+(?:\.\d+)?)\s+(.+)$/) ?? [];
    if (!unit || Number(count) <= 0 || portion.gramWeight <= 0) continue;

    const label = cleanText(unit);
    if (!label || label.length > MAX_LABEL_LENGTH || servings.has(label)) continue;
    servings.set(label, {
      label,
      grams: roundTo(portion.gramWeight / Number(count), 1),
    });
  }
  return [...servings.values()]
    .filter(({ grams }) => grams > 0)
    .slice(0, MAX_SERVINGS);
}

/** Turns one USDA record into a food. Amounts are already per 100 g in all three datasets. */
export function mapUsdaFood(raw: unknown): MappedFood {
  const food = usdaFoodSchema.parse(raw);
  const source = SOURCES[food.dataType];
  if (!source) return { skip: "unknown type" };

  const category =
    food.foodCategory?.description ??
    food.wweiaFoodCategory?.wweiaFoodCategoryDescription;
  if (category && SKIPPED_CATEGORIES.has(category)) {
    return { skip: "skipped category" };
  }

  const amounts = new Map(
    food.foodNutrients.map(({ nutrient, amount }) => [nutrient.id, amount]),
  );
  const read = (ids: number[]) =>
    ids.map((id) => amounts.get(id)).find((amount) => amount != null) ?? null;

  const protein = read(NUTRIENT_IDS.protein);
  const fat = read(NUTRIENT_IDS.fat);
  const carbs = read(NUTRIENT_IDS.carbs);
  if (protein === null || fat === null || carbs === null) {
    return { skip: "missing macro" };
  }

  const kcal = read(NUTRIENT_IDS.kcal) ?? 4 * protein + 4 * carbs + 9 * fat;
  const fiber = read(NUTRIENT_IDS.fiber);
  // fdcId changes between releases; these two do not.
  const stableId = food.foodCode ?? food.ndbNumber ?? `fdc:${food.fdcId}`;

  return {
    doc: {
      source,
      source_id: String(stableId),
      name: cleanText(food.description),
      aliases: [],
      category,
      per_hundred: {
        kcal: roundTo(kcal, 2),
        protein_g: roundTo(protein, 2),
        // "By difference" goes slightly below zero on some meats.
        carbs_g: Math.max(0, roundTo(carbs, 2)),
        fat_g: roundTo(fat, 2),
        fiber_g: fiber === null ? null : roundTo(fiber, 2),
      },
      servings: mapPortions(food.foodPortions),
      edible_pct: 100,
    },
  };
}

/** Reads the foods one line at a time: each line holds one, and the largest file is 211 MB. */
export async function readFoods(
  path: string,
  limit: number,
): Promise<MappedFood[]> {
  const mapped: MappedFood[] = [];
  const lines = createInterface({ input: createReadStream(path) });
  for await (const line of lines) {
    if (mapped.length >= limit) break;
    const text = line.trim();
    if (!text.startsWith("{") || text.endsWith("[")) continue;
    // The last food has no comma, and the file's closing "]}" follows it on the same line.
    const food = text.endsWith(",") ? text.slice(0, -1) : text.slice(0, -2);
    mapped.push(mapUsdaFood(JSON.parse(food)));
  }
  if (mapped.length === 0) {
    throw new Error("No foods found. The file format may have changed.");
  }
  return mapped;
}

/**
 * Imports one USDA FoodData Central JSON file (CC0): Foundation, SR Legacy or FNDDS.
 * Usage: tsx src/scripts/import-usda-foods.ts --path <file>.json [--limit 20] [--apply]
 */
async function main() {
  const options = readImportOptions(process.argv.slice(2));
  await runFoodImport(await readFoods(options.path, options.limit), options);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .catch((error: unknown) => {
      console.error(
        "Import failed:",
        error instanceof Error ? error.message : error,
      );
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
