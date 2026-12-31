import { formatNumber, kcalFromMacros } from "@/lib/food/macros";
import type { Macros } from "@/lib/food/types";

const KJ_PER_KCAL = 4.184;
const MAX_KCAL_PER_HUNDRED = 900;
const MAX_GRAMS_PER_HUNDRED = 100;

const roundTwo = (value: number) => Math.round(value * 100) / 100;

/** Rescales label values to 100 g. `grams` is what the label's numbers are for. */
export function perHundredFrom(label: Macros, grams: number): Macros {
  const scale = (value: number) => roundTwo((value * 100) / grams);
  return {
    kcal: scale(label.kcal),
    proteinG: scale(label.proteinG),
    carbsG: scale(label.carbsG),
    fatG: scale(label.fatG),
    fiberG: label.fiberG === null ? null : scale(label.fiberG),
  };
}

/** Why the server would refuse these values, or null. No real food has more than this in 100 g. */
export function perHundredProblem({
  kcal,
  proteinG,
  carbsG,
  fatG,
  fiberG,
}: Macros): string | null {
  if (kcal > MAX_KCAL_PER_HUNDRED) {
    return `That is ${formatNumber(kcal)} kcal per 100 g. Pure fat has 900. Check the serving size.`;
  }
  if (Math.max(proteinG, carbsG, fatG, fiberG ?? 0) > MAX_GRAMS_PER_HUNDRED) {
    return "That is over 100 g of a macro per 100 g. Check the serving size.";
  }
  return null;
}

export type LabelCheck =
  | { kind: "fine"; macroKcal: number }
  | { kind: "off"; macroKcal: number }
  | { kind: "kilojoules"; kcal: number };

/** Compares the label's calories with its macros. A hint only: labels round, and fiber and alcohol differ. */
export function checkLabel(
  kcal: number,
  macros: Pick<Macros, "proteinG" | "carbsG" | "fatG">,
): LabelCheck | null {
  const macroKcal = kcalFromMacros(macros);
  if (kcal <= 0 || macroKcal <= 0) return null;

  const ratio = kcal / macroKcal;
  if (ratio >= 3.8 && ratio <= 4.6) {
    return { kind: "kilojoules", kcal: Math.round(kcal / KJ_PER_KCAL) };
  }
  const difference = Math.abs(macroKcal - kcal);
  const isOff = difference > 0.25 * kcal && difference > 30;
  return { kind: isOff ? "off" : "fine", macroKcal };
}

/** A 24 character id in the server's own format, made here so a food can be used before it is sent. */
export function createObjectId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
