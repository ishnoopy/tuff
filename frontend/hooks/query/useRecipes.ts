import { api } from "@/lib/api";
import type { Recipe } from "@/lib/food/recipe";
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";

export const RECIPES_QUERY_KEY = "recipes";
// `lib/offlineQueue` registers the request, retries and cache updates under this key.
export const SAVE_RECIPE_KEY = ["nutrition", "saveRecipe"] as const;

export const saveRecipe = ({ id, ...values }: Recipe) =>
  api.put<{ data: Recipe }>(`/api/nutrition/recipes/${id}`, values);

/** Puts a saved recipe at the top of the cached list. */
export const withRecipe = (recipes: Recipe[] | undefined, recipe: Recipe) => [
  recipe,
  ...(recipes ?? []).filter(({ id }) => id !== recipe.id),
];

/** Hook for the user's recipes, unsent changes included. */
export const useRecipes = () => {
  const { data, isPending } = useQuery({
    queryKey: [RECIPES_QUERY_KEY],
    queryFn: async () =>
      (await api.get<{ data: Recipe[] }>("/api/nutrition/recipes")).data,
  });
  const queued = useMutationState({
    filters: { mutationKey: SAVE_RECIPE_KEY, status: "pending" },
    select: ({ state }) => state.variables as Recipe,
  });

  const recipes = useMemo(
    () => queued.reduce<Recipe[]>(withRecipe, data ?? []),
    [data, queued],
  );
  return { recipes, isPending };
};

/** Hook to add or change a recipe. Queued, because kitchens have bad signal too. */
export const useSaveRecipe = () =>
  useMutation<{ data: Recipe }, Error, Recipe>({
    mutationKey: SAVE_RECIPE_KEY,
  }).mutate;

/** Hook to remove a recipe. Needs a connection. */
export const useArchiveRecipe = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/nutrition/recipes/${id}`),
    networkMode: "always",
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: [RECIPES_QUERY_KEY] }),
  });
};
