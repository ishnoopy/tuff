import { CREATE_LOG_KEY, createLog } from "@/hooks/query/useLog";
import {
  SAVE_WORKOUT_SESSION_KEY,
  saveWorkoutSession,
} from "@/hooks/query/useWorkoutSession";
import { NetworkError } from "@/lib/api";
import { queryClient } from "@/lib/query-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { toast } from "sonner";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Queries the log screen needs to open with no signal: the plan and workout
 * to train from, today's and last time's logs, and who is logged in.
 */
const OFFLINE_QUERY_KEYS = new Set([
  "user",
  "settings",
  "plans",
  "workouts",
  "todayLogs",
  "latestLogs",
]);

/** `fetch` rejects with a TypeError when the request never reached the server; a session renewal that could not complete raises NetworkError. */
const neverReachedServer = (error: Error) =>
  error instanceof TypeError || error instanceof NetworkError;

// A gym with one bar of signal is "online" yet drops requests, so a save retries until it lands.
const retryUntilSent = {
  retry: (_failureCount: number, error: Error) => neverReachedServer(error),
  retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 30_000),
};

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

const persister = createSyncStoragePersister({
  storage: typeof window === "undefined" ? undefined : window.localStorage,
  key: "tuff-offline-cache",
});

export const persistOptions: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister,
  maxAge: ONE_DAY_MS,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === "success" &&
      OFFLINE_QUERY_KEYS.has(String(query.queryKey[0])),
    // The default keeps only paused saves. One mid-retry on weak signal is just as unsent.
    shouldDehydrateMutation: (mutation) => mutation.state.status === "pending",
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
}
