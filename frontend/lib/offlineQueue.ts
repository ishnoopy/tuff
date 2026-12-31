import {
  ANSWER_DAY_KEY,
  answerDay,
  CREATE_FOOD_LOG_KEY,
  createFoodLog,
  DELETE_FOOD_LOG_KEY,
  deleteFoodLog,
  FOOD_LOGS_QUERY_KEY,
  FOOD_QUEUE_KEY,
  type FoodLogRange,
  UPDATE_FOOD_LOG_KEY,
  updateFoodLog,
  withSavedEntry,
} from "@/hooks/query/useFoodLog";
import { CHECK_IN_QUERY_KEY } from "@/hooks/query/useCheckIn";
import { CREATE_LOG_KEY, createLog } from "@/hooks/query/useLog";
import { NUTRITION_SETUP_QUERY_KEY } from "@/hooks/query/useNutritionSetup";
import {
  CREATE_OWN_FOOD_KEY,
  createOwnFood,
  OWN_FOODS_QUERY_KEY,
  type OwnFood,
  withOwnFood,
} from "@/hooks/query/useOwnFoods";
import {
  RECIPES_QUERY_KEY,
  SAVE_RECIPE_KEY,
  saveRecipe,
  withRecipe,
} from "@/hooks/query/useRecipes";
import {
  SAVE_WEIGH_IN_KEY,
  saveWeighIn,
  WEIGHTS_QUERY_KEY,
} from "@/hooks/query/useWeights";
import {
  SAVE_WORKOUT_SESSION_KEY,
  saveWorkoutSession,
} from "@/hooks/query/useWorkoutSession";
import type { Recipe } from "@/lib/food/recipe";
import { clearDrafts } from "@/lib/food/recipeDraft";
import type { FoodLog } from "@/lib/food/types";
import { queryClient } from "@/lib/query-client";
import { retryUntilSent } from "@/lib/saveRetry";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { toast } from "sonner";

// Expiry deletes the whole stored cache, unsent saves included, so it has to outlast any break from the app.
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Queries the home, log and food screens need to open with no signal: the plan and workout
 * to train from, today's and last time's logs, stats, a month of food, and who is logged in.
 */
const OFFLINE_QUERY_KEYS = new Set([
  "user",
  "settings",
  "plans",
  "workouts",
  "todayLogs",
  "latestLogs",
  "stats",
  "recentLogs",
  "workoutSessions",
  FOOD_LOGS_QUERY_KEY,
  NUTRITION_SETUP_QUERY_KEY,
  OWN_FOODS_QUERY_KEY,
  RECIPES_QUERY_KEY,
  WEIGHTS_QUERY_KEY,
]);

// Registered on the client, not in a hook: after a reload the component that queued
// a save is gone, and these defaults are all a restored mutation has to run with.
queryClient.setMutationDefaults(CREATE_LOG_KEY, {
  mutationFn: createLog,
  ...retryUntilSent,
  // One at a time, in the order logged.
  scope: { id: "log-queue" },
  onError: (error, variables) => {
    console.error("Failed to save queued log:", error.message);
    toast.error(
      `Couldn't save ${variables.exerciseName ?? "that exercise"}. Log it again.`,
    );
  },
  onSettled: () => {
    for (const key of [
      "todayLogs",
      "latestLogs",
      "recentLogs",
      "exerciseHistory",
      "stats",
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  },
});

queryClient.setMutationDefaults(SAVE_WORKOUT_SESSION_KEY, {
  mutationFn: saveWorkoutSession,
  ...retryUntilSent,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["workoutSessions"] });
  },
  onError: (error) => {
    // Only cross-device duration is lost; this device keeps its own copy of the session.
    console.error("Failed to save workout session:", error.message);
  },
});

/** Updates every cached stretch of dates, so a sent save never blinks out before the next refetch. */
const updateFoodLogRanges = (change: (range: FoodLogRange) => FoodLogRange) =>
  queryClient.setQueriesData<FoodLogRange>(
    { queryKey: [FOOD_LOGS_QUERY_KEY] },
    (range) => range && change(range),
  );

const foodQueueDefaults = {
  ...retryUntilSent,
  // Its own line: a stuck workout save must not hold up food, or the other way round.
  scope: { id: "food-queue" },
  // A refused save stays until the user retries or removes it, so it must not be cleaned up.
  gcTime: Infinity,
  onError: (error: Error) => {
    console.error("Failed to save queued food change:", error.message);
    toast.error("Couldn't save a food entry. Open Food to try again.");
  },
  onSettled: () => {
    // Refetch once, after the last save of a batch.
    if (queryClient.isMutating({ mutationKey: [FOOD_QUEUE_KEY] }) === 1) {
      queryClient.invalidateQueries({ queryKey: [FOOD_LOGS_QUERY_KEY] });
    }
  },
};

const storeSavedEntry = ({ data }: { data: FoodLog }) =>
  updateFoodLogRanges((range) => withSavedEntry(range, data));

queryClient.setMutationDefaults(CREATE_FOOD_LOG_KEY, {
  ...foodQueueDefaults,
  mutationFn: createFoodLog,
  onSuccess: storeSavedEntry,
});

queryClient.setMutationDefaults(UPDATE_FOOD_LOG_KEY, {
  ...foodQueueDefaults,
  mutationFn: updateFoodLog,
  onSuccess: storeSavedEntry,
});

queryClient.setMutationDefaults(DELETE_FOOD_LOG_KEY, {
  ...foodQueueDefaults,
  mutationFn: deleteFoodLog,
  onSuccess: (_data, { clientId }) => {
    updateFoodLogRanges((range) => ({
      ...range,
      entries: range.entries.filter((entry) => entry.clientId !== clientId),
    }));
  },
});

queryClient.setMutationDefaults(ANSWER_DAY_KEY, {
  ...foodQueueDefaults,
  mutationFn: answerDay,
  onSuccess: (_data, answer) => {
    updateFoodLogRanges((range) => ({
      ...range,
      days: [
        ...range.days.filter(({ localDate }) => localDate !== answer.localDate),
        answer,
      ],
    }));
    // Whether a day counts decides what the check-in works out.
    queryClient.invalidateQueries({ queryKey: [CHECK_IN_QUERY_KEY] });
  },
});

queryClient.setMutationDefaults(SAVE_WEIGH_IN_KEY, {
  ...retryUntilSent,
  scope: { id: "nutrition-queue" },
  mutationFn: saveWeighIn,
  onSuccess: ({ data }) => {
    queryClient.setQueryData([WEIGHTS_QUERY_KEY], data);
    // The weigh-in also changes the profile weight and the weight setup suggests.
    queryClient.invalidateQueries({ queryKey: ["user"] });
    queryClient.invalidateQueries({ queryKey: [NUTRITION_SETUP_QUERY_KEY] });
    queryClient.invalidateQueries({ queryKey: [CHECK_IN_QUERY_KEY] });
  },
  onError: (error) => {
    console.error("Failed to save queued weigh-in:", error.message);
    toast.error("Couldn't save your weigh-in. Enter it again.");
  },
});

queryClient.setMutationDefaults(CREATE_OWN_FOOD_KEY, {
  ...retryUntilSent,
  scope: { id: "nutrition-queue" },
  mutationFn: createOwnFood,
  onSuccess: ({ data }) => {
    queryClient.setQueryData<OwnFood[]>([OWN_FOODS_QUERY_KEY], (foods) =>
      withOwnFood(foods, data),
    );
  },
  onError: (error) => {
    console.error("Failed to save queued food:", error.message);
    toast.error("Couldn't save your new food. Entries you logged with it are kept.");
  },
});

queryClient.setMutationDefaults(SAVE_RECIPE_KEY, {
  ...retryUntilSent,
  scope: { id: "nutrition-queue" },
  mutationFn: saveRecipe,
  onSuccess: ({ data }) => {
    queryClient.setQueryData<Recipe[]>([RECIPES_QUERY_KEY], (recipes) =>
      withRecipe(recipes, data),
    );
  },
  onError: (error) => {
    console.error("Failed to save queued recipe:", error.message);
    toast.error("Couldn't save your recipe. Entries you logged with it are kept.");
  },
});

const persister = createSyncStoragePersister({
  storage: typeof window === "undefined" ? undefined : window.localStorage,
  key: "tuff-offline-cache",
  // The default waits a second, so a save made just before closing the app was never stored.
  throttleTime: 100,
});

export const persistOptions: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister,
  maxAge: THIRTY_DAYS_MS,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === "success" &&
      OFFLINE_QUERY_KEYS.has(String(query.queryKey[0])),
    // The default keeps only paused saves. One mid-retry on weak signal is just as unsent.
    // A refused food save is kept too: Food shows it with Retry and Remove, also after a reload.
    shouldDehydrateMutation: ({ state, options }) =>
      state.status === "pending" ||
      (state.status === "error" && options.mutationKey?.[0] === FOOD_QUEUE_KEY),
  },
};

/** Sends everything that was still queued when the app last closed. Runs once the cache is restored. */
export async function resumeQueuedSaves(): Promise<void> {
  await queryClient.resumePausedMutations();

  // Restored mid-retry saves are pending but not paused, so the call above skips them.
  for (const mutation of queryClient.getMutationCache().getAll()) {
    if (mutation.state.status === "pending" && !mutation.state.isPaused) {
      mutation.continue().catch((error: unknown) => {
        console.error(
          "Failed to resume queued save:",
          error instanceof Error ? error.message : error,
        );
      });
    }
  }
}

/** Wipes cached data and queued saves from memory and the device, so nothing carries over to another account. */
export function clearOfflineCache(): void {
  queryClient.clear();
  void persister.removeClient();
  clearDrafts();
}
