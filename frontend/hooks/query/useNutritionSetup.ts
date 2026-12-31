import { api } from "@/lib/api";
import type {
  ManualTarget,
  TargetInputs,
  Targets,
} from "@/lib/food/targets";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const NUTRITION_SETUP_QUERY_KEY = "nutritionSetup";

/** Targets as saved, starting on a date. */
export interface NutritionTarget extends Targets {
  effectiveFrom: string;
  maintenanceKcal: number;
  basis: "equation" | "measured" | "manual";
  goalMode: TargetInputs["goalMode"];
  ratePctPerWeek: number;
  weightKgUsed: number;
}

export interface SetupInput extends TargetInputs {
  localDate: string;
  manualTarget: ManualTarget | null;
}

export interface NutritionSetup {
  isSetUp: boolean;
  /** Suggested answers before setup, the saved ones after. Null where the profile has nothing. */
  prefill: Omit<
    SetupInput,
    "localDate" | "weightKg" | "heightCm" | "age" | "sexForFormula"
  > & {
    weightKg: number | null;
    heightCm: number | null;
    age: number | null;
    sexForFormula: TargetInputs["sexForFormula"] | null;
  };
  /** Daily burn measured by check-ins. Null while the formula is all there is. */
  measuredKcal: number | null;
  /** Newest first. */
  targets: NutritionTarget[];
}

/** Hook for the goal, the setup answers and every target so far. */
export const useNutritionSetup = (enabled = true) =>
  useQuery({
    queryKey: [NUTRITION_SETUP_QUERY_KEY],
    queryFn: async () =>
      (await api.get<{ data: NutritionSetup }>("/api/nutrition/profile")).data,
    enabled,
  });

/** Hook to save setup. Needs a connection: the server works out the targets. */
export const useSaveNutritionSetup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SetupInput) =>
      (await api.put<{ data: NutritionSetup }>("/api/nutrition/profile", input))
        .data,
    // Fail at once with no signal, instead of waiting for one behind a spinner.
    networkMode: "always",
    onSuccess: (setup) => {
      queryClient.setQueryData([NUTRITION_SETUP_QUERY_KEY], setup);
      // Height and age are saved to the profile too.
      void queryClient.invalidateQueries({ queryKey: ["user"] });
    },
  });
};

/** The target for a day: the newest one that starts on or before it. */
export const targetOn = (
  targets: NutritionTarget[] | undefined,
  localDate: string,
) => targets?.find(({ effectiveFrom }) => effectiveFrom <= localDate);
