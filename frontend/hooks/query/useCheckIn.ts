import { NUTRITION_SETUP_QUERY_KEY } from "@/hooks/query/useNutritionSetup";
import { api } from "@/lib/api";
import type { Targets } from "@/lib/food/targets";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const CHECK_IN_QUERY_KEY = "nutritionCheckIn";

/** This week's check-in. Mirrors `CheckIn` in the backend's `check-in.service.ts`. */
export interface CheckIn {
  /** The Monday it is computed for; it covers the seven days before. */
  weekStart: string;
  isRecorded: boolean;
  lastWeek: {
    completeDays: number;
    weighIns: number;
    kcal: number | null;
    proteinG: number | null;
    trendKg: number;
    trendChangeKg: number;
    trendChangePct: number;
    goalPct: number;
  };
  daysToReview: { localDate: string; kcal: number }[];
  estimate: {
    previousKcal: number;
    kcal: number;
    /** Weeks of data behind it, up to 3. */
    weeks: number;
    holdReason: "few_days" | "no_weigh_in" | "gaps" | null;
  };
  isManual: boolean;
  currentTargets: Targets;
  newTargets: Targets | null;
}

/** Hook for this week's check-in. Null until there is a week of data. The server computes it, so it needs a connection. */
export const useCheckIn = (localDate: string, enabled = true) =>
  useQuery({
    queryKey: [CHECK_IN_QUERY_KEY, localDate],
    queryFn: async () =>
      (
        await api.get<{ data: CheckIn | null }>(
          `/api/nutrition/check-in?localDate=${localDate}`,
        )
      ).data,
    enabled,
  });

/** Hook to finish the week's check-in, with or without its new targets. */
export const useSaveCheckIn = (localDate: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (useNewTargets: boolean) =>
      (
        await api.post<{ data: CheckIn }>("/api/nutrition/check-in", {
          localDate,
          useNewTargets,
        })
      ).data,
    // Fail at once with no signal, instead of waiting for one behind a spinner.
    networkMode: "always",
    onSuccess: (checkIn) => {
      queryClient.setQueryData([CHECK_IN_QUERY_KEY, localDate], checkIn);
      return queryClient.invalidateQueries({
        queryKey: [NUTRITION_SETUP_QUERY_KEY],
      });
    },
  });
};
