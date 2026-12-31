import { loadFoodTable } from "@/lib/food/foodTable";
import type { Food } from "@/lib/food/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

const FOOD_TABLE_KEY = ["foodTable"] as const;
const NO_FOODS: Food[] = [];

/** Hook for the shared foods the device searches. Kept in Cache Storage, not in the saved query cache. */
export const useFoodTable = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: FOOD_TABLE_KEY,
    queryFn: () =>
      loadFoodTable((newer) =>
        queryClient.setQueryData(FOOD_TABLE_KEY, newer),
      ),
    // Runs with no signal too: the stored copy needs none.
    networkMode: "always",
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const foods = query.data ?? NO_FOODS;
  const byKey = useMemo(
    () => new Map(foods.map((food) => [food.key, food])),
    [foods],
  );
  return {
    foods,
    byKey,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
};
