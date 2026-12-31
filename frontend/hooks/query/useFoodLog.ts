import { useNow } from "@/hooks/useNow";
import { api } from "@/lib/api";
import { addDays, localDateOf } from "@/lib/food/dates";
import { applyQueue, type QueuedChange } from "@/lib/food/queuedEntries";
import type {
  DayAnswer,
  FoodLog,
  FoodLogChanges,
} from "@/lib/food/types";
import {
  type MutationKey,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

/** Every queued food save starts with this, so the queue can be read and cleared as one. */
export const FOOD_QUEUE_KEY = "food";
// `lib/offlineQueue` registers the request, retries and cache updates under these keys.
export const CREATE_FOOD_LOG_KEY = [FOOD_QUEUE_KEY, "createLog"] as const;
export const UPDATE_FOOD_LOG_KEY = [FOOD_QUEUE_KEY, "updateLog"] as const;
export const DELETE_FOOD_LOG_KEY = [FOOD_QUEUE_KEY, "deleteLog"] as const;
export const ANSWER_DAY_KEY = [FOOD_QUEUE_KEY, "answerDay"] as const;

export const FOOD_LOGS_QUERY_KEY = "foodLogs";

const HISTORY_DAYS = 30;
const DAYS_AHEAD = 7;

export interface UpdateFoodLogVariables {
  clientId: string;
  changes: FoodLogChanges;
}

export interface DeleteFoodLogVariables {
  clientId: string;
}

/** Entries and day answers for a stretch of dates, as cached on the device. */
export interface FoodLogRange {
  from: string;
  to: string;
  entries: FoodLog[];
  days: DayAnswer[];
}

const getFoodLogs = async (from: string, to: string): Promise<FoodLogRange> => {
  const { data } = await api.get<{
    data: Pick<FoodLogRange, "entries" | "days">;
  }>(`/api/nutrition/logs?from=${from}&to=${to}`);
  return { from, to, ...data };
};

const recentRange = (today: string) => ({
  from: addDays(today, -HISTORY_DAYS),
  to: addDays(today, DAYS_AHEAD),
});

export const createFoodLog = (entry: FoodLog) =>
  api.post<{ data: FoodLog }>("/api/nutrition/logs", entry);

export const updateFoodLog = ({ clientId, changes }: UpdateFoodLogVariables) =>
  api.patch<{ data: FoodLog }>(`/api/nutrition/logs/${clientId}`, changes);

export const deleteFoodLog = ({ clientId }: DeleteFoodLogVariables) =>
  api.delete(`/api/nutrition/logs/${clientId}`);

export const answerDay = ({ localDate, isComplete }: DayAnswer) =>
  api.put(`/api/nutrition/days/${localDate}`, { isComplete });

/** Puts what the server just stored into a cached range, or takes it out if its date moved away. */
export function withSavedEntry(
  range: FoodLogRange,
  entry: FoodLog,
): FoodLogRange {
  const others = range.entries.filter(
    ({ clientId }) => clientId !== entry.clientId,
  );
  const belongs = entry.localDate >= range.from && entry.localDate <= range.to;
  return { ...range, entries: belongs ? [...others, entry] : others };
}

const isKey = (key: MutationKey | undefined, wanted: readonly string[]) =>
  key?.[1] === wanted[1];

/** Food saves that are not on the server, in the order they were made. */
function useFoodQueue() {
  const unsent = useMutationState({
    filters: {
      mutationKey: [FOOD_QUEUE_KEY],
      predicate: ({ state }) =>
        state.status === "pending" || state.status === "error",
    },
    select: ({ options, state }) => ({
      key: options.mutationKey,
      failed: state.status === "error",
      variables: state.variables,
    }),
  });

  return useMemo(() => {
    const changes: QueuedChange[] = [];
    const answers: DayAnswer[] = [];
    for (const { key, failed, variables } of unsent) {
      if (isKey(key, CREATE_FOOD_LOG_KEY)) {
        changes.push({ kind: "create", failed, entry: variables as FoodLog });
      } else if (isKey(key, UPDATE_FOOD_LOG_KEY)) {
        const update = variables as UpdateFoodLogVariables;
        changes.push({ kind: "update", failed, ...update });
      } else if (isKey(key, DELETE_FOOD_LOG_KEY)) {
        const { clientId } = variables as DeleteFoodLogVariables;
        changes.push({ kind: "delete", failed, clientId });
      } else if (isKey(key, ANSWER_DAY_KEY) && !failed) {
        answers.push(variables as DayAnswer);
      }
    }
    return { changes, answers };
  }, [unsent]);
}

/**
 * Hook for the last 30 days of entries, plus `localDate` when it lies outside them.
 * Unsent saves are already applied, so the list is right with no signal.
 */
export const useFoodLogs = (localDate: string) => {
  const today = useNow()?.today ?? localDate;
  const { from, to } = recentRange(today);
  const isRecent = localDate >= from && localDate <= to;

  const recent = useQuery({
    queryKey: [FOOD_LOGS_QUERY_KEY, "recent"],
    queryFn: () => {
      const range = recentRange(localDateOf(new Date()));
      return getFoodLogs(range.from, range.to);
    },
  });
  const otherDay = useQuery({
    queryKey: [FOOD_LOGS_QUERY_KEY, localDate],
    queryFn: () => getFoodLogs(localDate, localDate),
    enabled: !isRecent,
  });
  const shown = isRecent ? recent : otherDay;
  const queue = useFoodQueue();

  const entries = useMemo(
    () =>
      applyQueue(
        [
          ...(recent.data?.entries ?? []),
          ...(isRecent ? [] : (otherDay.data?.entries ?? [])),
        ],
        queue.changes,
      ),
    [recent.data, otherDay.data, isRecent, queue.changes],
  );
  const answers = useMemo(
    () => [...(recent.data?.days ?? []), ...queue.answers],
    [recent.data, queue.answers],
  );

  return {
    entries,
    answers,
    waitingCount: queue.changes.filter(({ failed }) => !failed).length,
    isPending: shown.isPending,
    isError: shown.isError,
    refetch: shown.refetch,
  };
};

const clientIdOf = (variables: unknown) =>
  (variables as { clientId?: string } | undefined)?.clientId;

/** Hook with every way to change the food log. Each one is queued, shown at once, and sent when it can be. */
export const useFoodLogActions = () => {
  const queryClient = useQueryClient();
  const { mutate: create } = useMutation<unknown, Error, FoodLog>({
    mutationKey: CREATE_FOOD_LOG_KEY,
  });
  const { mutate: update } = useMutation<
    unknown,
    Error,
    UpdateFoodLogVariables
  >({ mutationKey: UPDATE_FOOD_LOG_KEY });
  const { mutate: remove } = useMutation<
    unknown,
    Error,
    DeleteFoodLogVariables
  >({ mutationKey: DELETE_FOOD_LOG_KEY });
  const { mutate: answer } = useMutation<unknown, Error, DayAnswer>({
    mutationKey: ANSWER_DAY_KEY,
  });

  /** Takes the refused saves of one entry out of the queue and returns them. */
  const takeFailed = useCallback(
    (clientId: string) => {
      const cache = queryClient.getMutationCache();
      const failed = cache.findAll({
        mutationKey: [FOOD_QUEUE_KEY],
        status: "error",
        predicate: ({ state }) => clientIdOf(state.variables) === clientId,
      });
      failed.forEach((mutation) => cache.remove(mutation));
      return failed;
    },
    [queryClient],
  );

  const retry = useCallback(
    (clientId: string) => {
      for (const { options, state } of takeFailed(clientId)) {
        if (isKey(options.mutationKey, CREATE_FOOD_LOG_KEY)) {
          create(state.variables as FoodLog);
        } else if (isKey(options.mutationKey, UPDATE_FOOD_LOG_KEY)) {
          update(state.variables as UpdateFoodLogVariables);
        }
      }
    },
    [create, takeFailed, update],
  );

  return { create, update, remove, answer, retry, discard: takeFailed };
};
