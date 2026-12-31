import { parseNumber } from "@/lib/food/amounts";
import type { Recipe, RecipeIngredient } from "@/lib/food/recipe";

const STORAGE_KEY = "tuff-recipe-drafts";
/** Where a recipe that has never been saved is kept. */
export const NEW_RECIPE = "new";

/** The builder's fields as typed. Kept on the phone, because cooking takes longer than an app stays open. */
export interface RecipeDraft {
  name: string;
  ingredients: RecipeIngredient[];
  water: string;
  yieldKind: Recipe["yieldKind"];
  /** What the scale showed, pot included when `pot` is filled in. */
  scale: string;
  pot: string;
  servings: string;
}

export const emptyDraft = (name = ""): RecipeDraft => ({
  name,
  ingredients: [],
  water: "",
  yieldKind: "all",
  scale: "",
  pot: "",
  servings: "",
});

const asText = (value: number | null) => (value ? String(value) : "");

export const draftFromRecipe = (recipe: Recipe): RecipeDraft => ({
  name: recipe.name,
  ingredients: recipe.ingredients,
  water: asText(recipe.waterAddedG),
  yieldKind: recipe.yieldKind,
  scale: asText(
    recipe.cookedWeightG && recipe.cookedWeightG + (recipe.potWeightG ?? 0),
  ),
  pot: asText(recipe.potWeightG),
  servings: asText(recipe.servings),
});

/** What the draft would be saved as. A pot heavier than the scale's reading gives a cooked weight of 0 or less. */
export function recipeFromDraft(draft: RecipeDraft): Omit<Recipe, "id"> {
  const scale = parseNumber(draft.scale) || null;
  const pot = parseNumber(draft.pot) || null;
  return {
    name: draft.name.trim(),
    ingredients: draft.ingredients,
    waterAddedG: parseNumber(draft.water) ?? 0,
    yieldKind: draft.yieldKind,
    cookedWeightG: scale && scale - (pot ?? 0),
    potWeightG: pot,
    servings: parseNumber(draft.servings) || null,
  };
}

function readAll(): Record<string, RecipeDraft> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch (error) {
    console.warn(
      "Stored recipe drafts were unreadable:",
      error instanceof Error ? error.message : error,
    );
    return {};
  }
}

/** The draft for a recipe id, or for `NEW_RECIPE`. */
export const readDraft = (key: string): RecipeDraft | undefined =>
  readAll()[key];

/** The draft to offer finishing, with where to do it. */
export function unfinishedDraft() {
  const [entry] = Object.entries(readAll());
  return entry && { key: entry[0], name: entry[1].name.trim() };
}

export function writeDraft(key: string, draft: RecipeDraft) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...readAll(), [key]: draft }),
  );
}

export function removeDraft(key: string) {
  const drafts = readAll();
  delete drafts[key];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
}

/** For signing out. */
export const clearDrafts = () => localStorage.removeItem(STORAGE_KEY);
