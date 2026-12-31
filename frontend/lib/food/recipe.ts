import { SERVING } from "@/lib/food/amounts";
import { formatNumber } from "@/lib/food/macros";
import { perHundredProblem } from "@/lib/food/ownFood";
import type { Food, Macros } from "@/lib/food/types";

/** The server refuses a cooked weight outside these shares of the raw weight. */
const MIN_COOKED_SHARE = 0.3;
const MAX_COOKED_SHARE = 5;
/** Above this the number is possible but usually a slip, such as weighing the pot too. */
const ODD_COOKED_SHARE = 1.5;

export interface RecipeIngredient {
  foodId: string;
  name: string;
  /** As weighed, bone and peel included when `ediblePct` is under 100. */
  grams: number;
  ediblePct: number;
  /** The food's values when the recipe was saved. */
  perHundred: Macros;
  isEstimate: boolean;
}

/** A recipe as the server stores it. */
export interface Recipe {
  /** Made on the device, so an entry logged offline can already point at it. */
  id: string;
  name: string;
  ingredients: RecipeIngredient[];
  waterAddedG: number;
  /** What the cooked weight covers: the whole pot, or the drained solids of a soup. */
  yieldKind: "all" | "solids";
  /** Without the pot. Null when it was not weighed. */
  cookedWeightG: number | null;
  potWeightG: number | null;
  servings: number | null;
}

type Batch = Pick<Recipe, "ingredients" | "waterAddedG" | "yieldKind">;

const scale = (macros: Macros, factor: number): Macros => ({
  kcal: macros.kcal * factor,
  proteinG: macros.proteinG * factor,
  carbsG: macros.carbsG * factor,
  fatG: macros.fatG * factor,
  fiberG: macros.fiberG === null ? null : macros.fiberG * factor,
});

/** Macros of one ingredient, unrounded. Bone, shell and peel count for nothing. */
export const ingredientMacros = ({
  perHundred,
  grams,
  ediblePct,
}: Pick<RecipeIngredient, "perHundred" | "grams" | "ediblePct">) =>
  scale(perHundred, (grams * ediblePct) / 100 / 100);

/** Macros of everything in the pot, unrounded. Cooking only moves water, so they stay the same cooked. */
export function recipeTotal(ingredients: RecipeIngredient[]): Macros {
  return ingredients.map(ingredientMacros).reduce<Macros>(
    (sum, macros) => ({
      kcal: sum.kcal + macros.kcal,
      proteinG: sum.proteinG + macros.proteinG,
      carbsG: sum.carbsG + macros.carbsG,
      fatG: sum.fatG + macros.fatG,
      fiberG:
        macros.fiberG === null
          ? sum.fiberG
          : (sum.fiberG ?? 0) + macros.fiberG,
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: null },
  );
}

/** What went in, in grams. Drained solids leave the added water behind. */
export function rawWeight({ ingredients, waterAddedG, yieldKind }: Batch) {
  const solids = ingredients.reduce((sum, { grams }) => sum + grams, 0);
  return yieldKind === "all" ? solids + waterAddedG : solids;
}

export interface YieldCheck {
  /** `error` blocks saving; `hint` only asks to look again. */
  kind: "error" | "hint";
  message: string;
}

/** Whether a cooked weight can be right, given what went in. */
export function checkYield(recipe: Omit<Recipe, "id" | "name">): YieldCheck | null {
  const raw = rawWeight(recipe);
  if (recipe.cookedWeightG === null || raw === 0) return null;

  const share = recipe.cookedWeightG / raw;
  if (share < MIN_COOKED_SHARE || share > MAX_COOKED_SHARE) {
    return {
      kind: "error",
      message: `${formatNumber(raw)} g went in, so ${formatNumber(recipe.cookedWeightG)} g cooked can't be right. Check the scale.`,
    };
  }
  const { perHundred } = valuesOf(recipe);
  if (perHundred && perHundredProblem(perHundred)) {
    return {
      kind: "error",
      message: "That is more calories than the food can hold. Check the cooked weight.",
    };
  }
  return share > ODD_COOKED_SHARE
    ? {
        kind: "hint",
        message: "That's a big change from the raw weight. Did you weigh the pot too, or add water?",
      }
    : null;
}

/** Values to log with: per 100 g by weight, or per serving when only a serving count is known. */
export function valuesOf(
  recipe: Omit<Recipe, "id" | "name">,
): Pick<Food, "perHundred" | "perServing" | "batch"> {
  const total = recipeTotal(recipe.ingredients);
  if (recipe.cookedWeightG === null && recipe.servings) {
    return { perServing: scale(total, 1 / recipe.servings) };
  }
  const grams = recipe.cookedWeightG ?? rawWeight(recipe);
  return {
    perHundred: scale(total, 100 / grams),
    batch: { grams, isEstimated: recipe.cookedWeightG === null },
  };
}

/** A recipe as something to log. */
export function foodFromRecipe(recipe: Recipe): Food {
  const values = valuesOf(recipe);
  return {
    key: `recipe:${recipe.id}`,
    itemType: "recipe",
    id: recipe.id,
    source: "recipe",
    name: recipe.name,
    aliases: [],
    ...values,
    servings:
      values.batch && recipe.servings
        ? [{ label: SERVING, grams: values.batch.grams / recipe.servings }]
        : [],
    ediblePct: 100,
    isEstimate: recipe.ingredients.some(({ isEstimate }) => isEstimate),
  };
}
