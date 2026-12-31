import mongoose from "mongoose";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { IServing } from "../models/food.model.js";
import { roundTo } from "../utils/nutrition/macros.js";
import {
  type MappedFood,
  readImportOptions,
  runFoodImport,
} from "./food-import.js";

const valueRow = z.object({ key: z.string(), value: z.number().nullish() });

const philfctFoodSchema = z.object({
  id: z.string(),
  name: z.string(),
  food_group: z.string().nullish(),
  alternative_name: z.string().nullish(),
  edible_portion_pct: z.number().nullish(),
  nutrients: z.array(valueRow),
  measurements: z.array(valueRow),
});

const COOKED_RICE: IServing[] = [
  { label: "cup", grams: 160 },
  { label: "½ cup", grams: 80 },
];
const EGG: IServing[] = [{ label: "piece", grams: 50 }];
const OIL: IServing[] = [
  { label: "tbsp", grams: 14 },
  { label: "tsp", grams: 4.5 },
];
const SUGAR: IServing[] = [
  { label: "tbsp", grams: 12.5 },
  { label: "tsp", grams: 4 },
];
const SPREAD: IServing[] = [{ label: "tbsp", grams: 14 }];
const VINEGAR: IServing[] = [{ label: "tbsp", grams: 15 }];
const EVAPORATED: IServing[] = [{ label: "tbsp", grams: 16 }];

/** Household measures by PhilFCT id. The source has none, and weighing rice in cups is how it is eaten. */
const STAPLE_SERVINGS: Record<string, IServing[]> = {
  A020: COOKED_RICE,
  A021: COOKED_RICE,
  A023: COOKED_RICE,
  A042: [{ label: "piece", grams: 30 }],
  A149: [{ label: "½ cup", grams: 40 }],
  C058: [{ label: "tbsp", grams: 16 }],
  H003: EGG,
  H004: EGG,
  J014: [{ label: "cup", grams: 244 }],
  J015: EVAPORATED,
  J016: EVAPORATED,
  J025: [{ label: "tbsp", grams: 19 }],
  K001: SPREAD,
  K004: SPREAD,
  K006: SPREAD,
  K007: SPREAD,
  K008: OIL,
  K009: OIL,
  M042: SUGAR,
  M046: SUGAR,
  N011: [{ label: "tbsp", grams: 18 }],
  N023: [{ label: "tbsp", grams: 16 }],
  N027: VINEGAR,
  N028: VINEGAR,
  N029: VINEGAR,
};

const ABBREVIATIONS: Record<string, string> = {
  "w/": "with",
  "w/o": "without",
  bbq: "barbecue",
  btl: "bottled",
  choc: "chocolate",
  ckd: "cooked",
  cnd: "canned",
  conc: "concentrate",
  cond: "condensed",
  drnd: "drained",
  drnk: "drink",
  enr: "enriched",
  flvr: "flavor",
  grtd: "grated",
  inst: "instant",
  jce: "juice",
  lvs: "leaves",
  marg: "margarine",
  prep: "prepared",
  pwdr: "powder",
  recon: "reconstituted",
  sce: "sauce",
  sweetn: "sweetened",
  veg: "vegetable",
};

/** Spells out the table's shorthand, so "leaves" finds "lvs". Keeps a leading capital. */
export function expandAbbreviations(name: string): string {
  return name.replace(/[A-Za-z]+(?:\/o\b|\/(?=\s|$))?/g, (token) => {
    const full = ABBREVIATIONS[token.toLowerCase()];
    if (!full) return token;
    return /^[A-Z]/.test(token) ? full[0].toUpperCase() + full.slice(1) : full;
  });
}

const HAS_COOKING_STATE =
  /\b(boiled|broiled|fried|barbecue|steamed|roasted|blanched|cooked|toasted|dried|smoked|juice)\b/i;

/** The table lists fresh meat (F) and fish (G) first, then processed products from these numbers on. */
const FIRST_PROCESSED: Record<string, number> = { F: 213, G: 149 };

/**
 * Adds "raw" where the table leaves it out. It names only the cooked versions, and
 * weighing cooked chicken against the raw row is about 25% off.
 */
export function withRawState(id: string, name: string): string {
  if (HAS_COOKING_STATE.test(name)) return name;
  const isFreshMeat = Number(id.slice(1)) < (FIRST_PROCESSED[id[0]] ?? 0);
  const isUncookedRice = /^Rice, (well-|under)?milled/.test(name);
  return isFreshMeat || isUncookedRice ? `${name}, raw` : name;
}

/** Turns one PhilFCT record into a food. Energy sits under `measurements`, not with the other nutrients. */
export function mapPhilfctFood(raw: unknown): MappedFood {
  const food = philfctFoodSchema.parse(raw);
  const read = (rows: z.infer<typeof valueRow>[], key: string) =>
    rows.find((row) => row.key === key)?.value ?? null;

  const kcal = read(food.measurements, "energy_calculated_kcal");
  if (kcal === null) return { skip: "no energy" };

  const protein = read(food.nutrients, "protein_g");
  const fat = read(food.nutrients, "total_fat_g");
  const carbs = read(food.nutrients, "carbohydrate_total_g");
  if (protein === null || fat === null || carbs === null) {
    return { skip: "missing macro" };
  }

  const fiber = read(food.nutrients, "fiber_total_dietary_g");
  const aliases = (food.alternative_name ?? "")
    .split("/")
    .map((alias) => alias.trim())
    .filter((alias) => alias !== "" && alias !== "N" && alias !== "A");

  return {
    doc: {
      source: "philfct",
      source_id: food.id,
      name: withRawState(food.id, expandAbbreviations(food.name)),
      aliases,
      category: food.food_group ?? undefined,
      per_hundred: {
        kcal: roundTo(kcal, 2),
        protein_g: roundTo(protein, 2),
        carbs_g: roundTo(carbs, 2),
        fat_g: roundTo(fat, 2),
        fiber_g: fiber === null ? null : roundTo(fiber, 2),
      },
      servings: STAPLE_SERVINGS[food.id] ?? [],
      edible_pct: food.edible_portion_pct ?? 100,
    },
  };
}

/**
 * Imports the Philippine Food Composition Tables (DOST-FNRI) from a clone of nedpals/fct-fnri-api.
 * Usage: tsx src/scripts/import-philfct-foods.ts --path <clone>/data/foods [--limit 20] [--apply]
 */
async function main() {
  const options = readImportOptions(process.argv.slice(2));
  const files = (await readdir(options.path))
    .filter((file) => file.endsWith(".json") && file !== "index.json")
    .sort()
    .slice(0, options.limit);

  const mapped = await Promise.all(
    files.map(async (file) =>
      mapPhilfctFood(
        JSON.parse(await readFile(path.join(options.path, file), "utf8")),
      ),
    ),
  );
  await runFoodImport(mapped, options);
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
