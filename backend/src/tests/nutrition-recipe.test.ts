import { beforeEach, describe, expect, it, vi } from "vitest";
import * as recipeRepository from "../repositories/recipe.repository.js";
import { type RecipeValues, saveRecipe } from "../services/recipe.service.js";

vi.mock("../repositories/recipe.repository.js");

const soup: RecipeValues = {
  name: "Sinigang",
  ingredients: [
    {
      foodId: "a".repeat(24),
      name: "Pork",
      grams: 1500,
      ediblePct: 100,
      perHundred: {
        kcal: 187,
        proteinG: 10,
        carbsG: 0,
        fatG: 10,
        fiberG: null,
      },
      isEstimate: false,
    },
  ],
  waterAddedG: 3500,
  yieldKind: "all",
  cookedWeightG: null,
  potWeightG: null,
  servings: null,
};

const save = (changes: Partial<RecipeValues> = {}) =>
  saveRecipe("user", "b".repeat(24), { ...soup, ...changes });

describe("saveRecipe", () => {
  beforeEach(() => {
    vi.mocked(recipeRepository.upsertOne).mockReset();
    vi.mocked(recipeRepository.upsertOne).mockResolvedValue({
      id: "b".repeat(24),
      ...soup,
    });
  });

  it("refuses a cooked weight that what went in cannot give", async () => {
    await expect(save({ cookedWeightG: 1000 })).rejects.toThrow("0.3 to 5");
    await expect(save({ cookedWeightG: 26_000 })).rejects.toThrow("0.3 to 5");
    expect(recipeRepository.upsertOne).not.toHaveBeenCalled();
  });

  it("compares drained solids without the water", async () => {
    await expect(
      save({ cookedWeightG: 1000, yieldKind: "solids" }),
    ).resolves.toBeDefined();
  });

  it("refuses an id that belongs to someone else", async () => {
    vi.mocked(recipeRepository.upsertOne).mockResolvedValue(null);
    await expect(save()).rejects.toThrow("That id is taken");
  });
});
