import { carryAmount } from "@/lib/food/amounts";
import { macrosFor } from "@/lib/food/macros";
import {
  checkYield,
  foodFromRecipe,
  ingredientMacros,
  type Recipe,
  type RecipeIngredient,
  valuesOf,
} from "@/lib/food/recipe";
import { describe, expect, it } from "vitest";

const ingredient = (
  name: string,
  grams: number,
  [kcal, proteinG, fatG, carbsG, fiberG]: number[],
): RecipeIngredient => ({
  foodId: name,
  name,
  grams,
  ediblePct: 100,
  perHundred: { kcal, proteinG, fatG, carbsG, fiberG },
  isEstimate: false,
});

const adobo: Recipe = {
  id: "adobo",
  name: "Chicken adobo",
  ingredients: [
    ingredient("Chicken thigh", 1000, [149, 19.8, 7.7, 0, 0]),
    ingredient("Soy sauce", 120, [75, 3.5, 0.1, 15, 1]),
    ingredient("Coconut vinegar", 120, [7, 0, 0.1, 1.4, 0]),
    ingredient("Garlic", 30, [129, 7, 0.3, 24.6, 1.7]),
    ingredient("Coconut oil", 15, [892, 0, 99.1, 0, 0]),
    ingredient("Brown sugar", 10, [398, 0.1, 0.3, 98.7, 0]),
  ],
  waterAddedG: 0,
  yieldKind: "all",
  cookedWeightG: 1150,
  potWeightG: null,
  servings: null,
};

const grams = (value: number) => ({
  quantity: value,
  unitLabel: "g",
  grams: value,
});

describe("recipes", () => {
  it("matches the adobo example by cooked weight", () => {
    const food = foodFromRecipe(adobo);
    expect(food.perHundred?.kcal).toBeCloseTo(156.58, 2);
    expect(macrosFor(food, grams(250))).toEqual({
      kcal: 391,
      proteinG: 44.4,
      fatG: 20,
      carbsG: 8,
      fiberG: 0.4,
    });
    const nextBatch = foodFromRecipe({ ...adobo, cookedWeightG: 1240 });
    expect(nextBatch.perHundred?.kcal).toBeCloseTo(145.22, 2);
  });

  it("offers servings only when the weight is unknown", () => {
    const food = foodFromRecipe({ ...adobo, cookedWeightG: null, servings: 5 });
    const servings = (quantity: number) =>
      macrosFor(food, { quantity, unitLabel: "serving", grams: null }).kcal;
    expect([servings(1), servings(1.5)]).toEqual([360, 540]);
    expect(food.perHundred).toBeUndefined();
  });

  it("counts a soup's water as weight without calories", () => {
    const soup: Recipe = {
      ...adobo,
      ingredients: [ingredient("Pork", 1500, [2800 / 15, 10, 10, 0, 0])],
      waterAddedG: 2000,
      cookedWeightG: null,
    };
    expect(macrosFor(foodFromRecipe(soup), grams(400)).kcal).toBe(320);
    expect(valuesOf(soup).batch).toEqual({ grams: 3500, isEstimated: true });
  });

  it("counts only the edible share of a bone-in cut", () => {
    const thigh = { ...adobo.ingredients[0], grams: 1500, ediblePct: 66 };
    expect(ingredientMacros(thigh).kcal).toBeCloseTo(990 * 1.49, 5);
  });

  it("refuses impossible cooked weights and questions odd ones", () => {
    const check = (cookedWeightG: number, extra: Partial<Recipe> = {}) =>
      checkYield({ ...adobo, cookedWeightG, ...extra })?.kind;
    expect(check(1150)).toBeUndefined();
    expect(check(2100)).toBe("hint");
    expect(check(300)).toBe("error");
    expect(check(7000)).toBe("error");
    // Drained solids are compared without the water, or every soup would be refused.
    expect(check(900, { waterAddedG: 3000, yieldKind: "solids" })).toBeUndefined();
    expect(check(900, { waterAddedG: 3000 })).toBe("error");
  });
});

describe("carryAmount", () => {
  const recipe = foodFromRecipe({ ...adobo, servings: 5 });

  it("uses the new batch's serving weight, not the old one's", () => {
    expect(
      carryAmount(recipe, { quantity: 2, unitLabel: "serving", grams: 500 }),
    ).toEqual({ quantity: 2, unitLabel: "serving", grams: 460 });
  });

  it("keeps the weight when the unit is gone, and starts over when neither fits", () => {
    expect(
      carryAmount(recipe, { quantity: 1, unitLabel: "bowl", grams: 300 }),
    ).toEqual(grams(300));
    const servingsOnly = foodFromRecipe({
      ...adobo,
      cookedWeightG: null,
      servings: 5,
    });
    expect(carryAmount(servingsOnly, grams(250))).toEqual({
      quantity: 1,
      unitLabel: "serving",
      grams: null,
    });
  });
});
