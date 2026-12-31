import { api } from "@/lib/api";
import type { Food, Macros, Serving } from "@/lib/food/types";
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";

export const OWN_FOODS_QUERY_KEY = "ownFoods";
// `lib/offlineQueue` registers the request, retries and cache updates under this key.
export const CREATE_OWN_FOOD_KEY = ["nutrition", "createFood"] as const;

/** A food the user typed in, as the server stores it. */
export interface OwnFood {
  /** Made on the device, so an entry logged offline can already point at it. */
  id: string;
  name: string;
  brand?: string;
  perHundred: Macros;
  servings: Serving[];
  isEstimate: boolean;
}

export const createOwnFood = (food: OwnFood) =>
  api.post<{ data: OwnFood }>("/api/nutrition/foods", food);

/** Puts a saved food at the top of the cached list. */
export const withOwnFood = (foods: OwnFood[] | undefined, food: OwnFood) => [
  food,
  ...(foods ?? []).filter(({ id }) => id !== food.id),
];

export const foodFromOwn = (food: OwnFood): Food => ({
  key: `food:${food.id}`,
  itemType: "food",
  id: food.id,
  source: "custom",
  name: food.name,
  brand: food.brand || undefined,
  aliases: [],
  perHundred: food.perHundred,
  servings: food.servings,
  ediblePct: 100,
  isEstimate: food.isEstimate,
});

/** Hook for the foods the user typed in, unsent ones included. */
export const useOwnFoods = () => {
  const { data, isPending } = useQuery({
    queryKey: [OWN_FOODS_QUERY_KEY],
    queryFn: async () =>
      (await api.get<{ data: OwnFood[] }>("/api/nutrition/foods/mine")).data,
  });
  const queued = useMutationState({
    filters: { mutationKey: CREATE_OWN_FOOD_KEY, status: "pending" },
    select: ({ state }) => state.variables as OwnFood,
  });

  const foods = useMemo(
    () => queued.reduce<OwnFood[]>(withOwnFood, data ?? []),
    [data, queued],
  );
  return { foods, isPending };
};

/** Hook to add a food. Queued, so it works with no signal. */
export const useCreateOwnFood = () =>
  useMutation<{ data: OwnFood }, Error, OwnFood>({
    mutationKey: CREATE_OWN_FOOD_KEY,
  }).mutate;

/** Hook to change or remove a food. Needs a connection. */
export const useEditOwnFood = () => {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: [OWN_FOODS_QUERY_KEY] });

  const update = useMutation({
    mutationFn: ({ id, ...values }: OwnFood) =>
      api.patch(`/api/nutrition/foods/${id}`, values),
    networkMode: "always",
    onSuccess: refresh,
  });
  const archive = useMutation({
    mutationFn: (id: string) => api.delete(`/api/nutrition/foods/${id}`),
    networkMode: "always",
    onSuccess: refresh,
  });
  return { update, archive };
};
