import type { IRecipe } from "../models/recipe.model.js";
import * as recipeRepository from "../repositories/recipe.repository.js";
import { BadRequestError } from "../utils/errors.js";

/** Cooking moves water, but never this much. Outside it, the scale or a unit is wrong. */
const MIN_COOKED_SHARE = 0.3;
const MAX_COOKED_SHARE = 5;

export type RecipeValues = Omit<
  IRecipe,
  "id" | "userId" | "archivedAt" | "createdAt" | "updatedAt"
>;

/** What the cooked weight is compared with. Drained solids leave the added water behind. */
function rawWeightOf({ ingredients, waterAddedG, yieldKind }: RecipeValues) {
  const solids = ingredients.reduce((sum, { grams }) => sum + grams, 0);
  return yieldKind === "all" ? solids + waterAddedG : solids;
}

// Lists the user's recipes with their ingredients, newest change first.
export async function listRecipes(userId: string): Promise<IRecipe[]> {
  return await recipeRepository.findMany(userId);
}

// Creates or replaces a recipe under the id the device made, however many times it is sent.
// Rules: a cooked weight must be 0.3 to 5 times the raw weight.
// Does NOT: change entries already logged; each keeps the batch it was logged from.
export async function saveRecipe(
  userId: string,
  id: string,
  recipe: RecipeValues,
): Promise<IRecipe> {
  if (recipe.cookedWeightG !== null) {
    const share = recipe.cookedWeightG / rawWeightOf(recipe);
    if (share < MIN_COOKED_SHARE || share > MAX_COOKED_SHARE) {
      throw new BadRequestError(
        "Cooked weight must be 0.3 to 5 times the raw weight",
      );
    }
  }

  const saved = await recipeRepository.upsertOne(userId, id, recipe);
  if (!saved) {
    throw new BadRequestError("That id is taken");
  }
  return saved;
}

// Takes a recipe out of search. Safe to repeat.
// Does NOT: delete it; past entries may still point at it.
export async function archiveRecipe(userId: string, id: string) {
  await recipeRepository.archiveOne(userId, id);
}
