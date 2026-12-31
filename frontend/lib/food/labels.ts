import { formatNumber } from "@/lib/food/macros";
import type { Food, FoodSource } from "@/lib/food/types";

const SOURCE_LABELS: Record<FoodSource, string> = {
  philfct: "PhilFCT",
  usda_foundation: "USDA",
  usda_sr_legacy: "USDA",
  usda_fndds: "USDA",
  custom: "Yours",
  recipe: "Recipe",
  quick: "Quick add",
  estimate: "AI estimate",
};

export const sourceLabel = (food: Pick<Food, "source" | "brand">) =>
  food.brand || SOURCE_LABELS[food.source];

/** "PhilFCT · 129 kcal per 100 g", with the full credit the table's makers ask for. */
export function describeSource(food: Food): string {
  const source =
    food.source === "philfct"
      ? "Philippine Food Composition Tables, DOST-FNRI"
      : sourceLabel(food);
  const energy = food.perHundred
    ? `${formatNumber(food.perHundred.kcal)} kcal per 100 g`
    : `${formatNumber(food.perServing?.kcal ?? 0)} kcal per serving`;
  const batch =
    food.batch &&
    `batch ${formatNumber(food.batch.grams)} g ${food.batch.isEstimated ? "raw, not weighed cooked" : "cooked"}`;
  return [source, batch, energy, food.isEstimate && "est."]
    .filter(Boolean)
    .join(" · ");
}
