import { foodFromOwn, useOwnFoods } from "@/hooks/query/useOwnFoods";
import { useFoodTable } from "@/hooks/query/useFoodTable";
import { useRecipes } from "@/hooks/query/useRecipes";
import { foodFromRecipe } from "@/lib/food/recipe";
import { useMemo } from "react";

/** Hook for everything that can be searched on the device: the user's own foods and recipes, then the shared table. */
export const useFoods = () => {
  const table = useFoodTable();
  const own = useOwnFoods();
  const { recipes } = useRecipes();
  const ownFoods = useMemo(() => own.foods.map(foodFromOwn), [own.foods]);

  /** Recipes and own foods together. */
  const mine = useMemo(
    () => [...recipes.map(foodFromRecipe), ...ownFoods],
    [recipes, ownFoods],
  );

  const byKey = useMemo(
    () =>
      new Map([
        ...table.byKey,
        ...mine.map((food) => [food.key, food] as const),
      ]),
    [table.byKey, mine],
  );
  return { table, ownFoods, mine, byKey };
};
