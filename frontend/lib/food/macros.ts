import type { Amount, Food, Macros } from "@/lib/food/types";

/** Limits the server enforces too, so nothing is queued that it would refuse. */
export const MAX_ENTRY_KCAL = 5000;
export const MAX_ENTRY_GRAMS = 5000;

const NO_MACROS: Macros = {
  kcal: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  fiberG: null,
};

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function multiply(macros: Macros, factor: number): Macros {
  return {
    kcal: roundTo(macros.kcal * factor, 0),
    proteinG: roundTo(macros.proteinG * factor, 1),
    carbsG: roundTo(macros.carbsG * factor, 1),
    fatG: roundTo(macros.fatG * factor, 1),
    fiberG:
      macros.fiberG === null ? null : roundTo(macros.fiberG * factor, 1),
  };
}

/** Macros of an amount, rounded exactly as the server rounds them. */
export function macrosFor(
  food: Pick<Food, "perHundred" | "perServing">,
  { quantity, grams }: Amount,
): Macros {
  if (food.perHundred) return multiply(food.perHundred, (grams ?? 0) / 100);
  if (food.perServing) return multiply(food.perServing, quantity);
  return NO_MACROS;
}

/** Adds rows up. Unknown fiber counts as 0; the sum is unknown only when every row is. */
export function sumMacros(rows: Macros[]): Macros {
  return rows.reduce<Macros>(
    (total, row) => ({
      kcal: total.kcal + row.kcal,
      proteinG: roundTo(total.proteinG + row.proteinG, 1),
      carbsG: roundTo(total.carbsG + row.carbsG, 1),
      fatG: roundTo(total.fatG + row.fatG, 1),
      fiberG:
        row.fiberG === null
          ? total.fiberG
          : roundTo((total.fiberG ?? 0) + row.fiberG, 1),
    }),
    NO_MACROS,
  );
}

/** Calories worked out from the macros: 4 per gram of protein and carbs, 9 per gram of fat. */
export function kcalFromMacros(
  macros: Pick<Macros, "proteinG" | "carbsG" | "fatG">,
): number {
  return Math.round(
    4 * macros.proteinG + 4 * macros.carbsG + 9 * macros.fatG,
  );
}

/** "1,213", "44.4", "5": thousands separated, at most one decimal. */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/** "350 g", "1.5 cup". */
export function formatAmount({ quantity, unitLabel }: Amount): string {
  const number = quantity.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return `${number} ${unitLabel}`;
}
