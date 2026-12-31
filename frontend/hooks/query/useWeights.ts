import { api } from "@/lib/api";
import {
  useMutation,
  useMutationState,
  useQuery,
} from "@tanstack/react-query";

export const WEIGHTS_QUERY_KEY = "weights";
// `lib/offlineQueue` registers the request, retries and cache updates under this key.
export const SAVE_WEIGH_IN_KEY = ["nutrition", "weighIn"] as const;

export interface WeighIn {
  localDate: string;
  weightKg: number;
}

export interface WeightHistory {
  /** Oldest first. */
  entries: (WeighIn & { trendKg: number })[];
  trend: {
    kg: number;
    weekChangeKg: number | null;
    isSettling: boolean;
  } | null;
}

export const saveWeighIn = ({ localDate, weightKg }: WeighIn) =>
  api.put<{ data: WeightHistory }>(`/api/nutrition/weights/${localDate}`, {
    weightKg,
  });

/** Hook for weigh-ins and their trend. Unsent weigh-ins are included; the trend waits for the server. */
export const useWeights = () => {
  const { data, isPending } = useQuery({
    queryKey: [WEIGHTS_QUERY_KEY],
    queryFn: async () =>
      (await api.get<{ data: WeightHistory }>("/api/nutrition/weights")).data,
  });
  const queued = useMutationState({
    filters: { mutationKey: SAVE_WEIGH_IN_KEY, status: "pending" },
    select: ({ state }) => state.variables as WeighIn,
  });

  const weights = new Map(
    [...(data?.entries ?? []), ...queued].map(({ localDate, weightKg }) => [
      localDate,
      weightKg,
    ]),
  );
  const latestDate = [...weights.keys()].sort().at(-1);

  return {
    isPending,
    entries: data?.entries ?? [],
    trend: data?.trend ?? null,
    weightOn: (localDate: string) => weights.get(localDate),
    latestWeight: latestDate ? weights.get(latestDate) : undefined,
  };
};

/** Hook to save the weigh-in of a day. Queued, so it works with no signal. */
export const useSaveWeighIn = () =>
  useMutation<{ data: WeightHistory }, Error, WeighIn>({
    mutationKey: SAVE_WEIGH_IN_KEY,
  }).mutate;
