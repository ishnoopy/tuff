import { api } from "@/lib/api";
import { omit } from "lodash";
import { useMemo } from "react";
import { IExercise, ILog, IPlan, IWorkout } from "@/types";
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from "@tanstack/react-query";

interface Setting {
  id?: string;
  userId: string;
  settings: {
    restDays?: number;
    timezone?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

/** Key the offline queue registers its defaults under; every new-log mutation must use it. */
export const CREATE_LOG_KEY = ["createLog"] as const;

export interface CreateLogPayload {
  /** Made up on the device so a retried save is recognised by the server, not stored twice. */
  clientId: string;
  /** Shown while the log is queued; never sent to the server. */
  exerciseName?: string;
  planId: string;
  workoutId: string;
  exerciseId: string;
  sets: Array<{
    setNumber: number;
    reps: number;
    weight: number;
    notes?: string;
  }>;
  rateOfPerceivedExertion?: number;
  durationMinutes?: number;
  notes?: string;
}

/** The personal record a new log beat, if any. Weight and volume are in kg. */
export interface LogRecord {
  type: "weight" | "reps" | "volume";
  value: number;
  previous: number;
}

export interface CreateLogResponse {
  data: ILog & { record: LogRecord | null };
}

interface UpdateLogPayload {
  id: string;
  sets?: Array<{
    setNumber: number;
    reps: number;
    weight: number;
    notes?: string;
  }>;
  rateOfPerceivedExertion?: number;
  notes?: string;
}

interface GetTodayLogsParams {
  activePlanId: string;
  activeWorkoutId: string;
  startOfDay: Date;
  endOfDay: Date;
}

interface GetLatestLogsParams {
  exerciseIds: string[];
}

interface GetRecentLogsParams {
  limit?: number;
}

/**
 * Fetches user settings.
 */
const getSettings = () => api.get<{ data: Setting }>("/api/settings");

/**
 * Hook to fetch user settings.
 */
export const useGetSettings = (
  options?: Omit<
    UseQueryOptions<{ data: Setting }, Error, Setting>,
    "queryKey" | "queryFn"
  >,
) => {
  return useQuery({
    queryKey: ["settings"],
    queryFn: getSettings,
    retry: false,
    select: (data) => data.data,
    ...options,
  });
};

/**
 * Fetches today's logs for a specific plan and workout.
 */
const getTodayLogs = async ({
  activePlanId,
  activeWorkoutId,
  startOfDay,
  endOfDay,
}: GetTodayLogsParams) => {
  return api.get<{ data: ILog[] }>(
    `/api/logs?plan_id=${activePlanId}&workout_id=${activeWorkoutId}&start_date=${startOfDay.toISOString()}&end_date=${endOfDay.toISOString()}`,
  );
};

/**
 * Hook to fetch today's logs.
 */
export const useGetTodayLogs = (
  params: GetTodayLogsParams,
  options?: Omit<
    UseQueryOptions<{ data: ILog[] }, Error, ILog[]>,
    "queryKey" | "queryFn"
  >,
) => {
  const query = useQuery({
    queryKey: [
      "todayLogs",
      params.activePlanId,
      params.activeWorkoutId,
      params.startOfDay.toISOString(),
      params.endOfDay.toISOString(),
    ],
    queryFn: () => getTodayLogs(params),
    enabled: !!params.activePlanId && !!params.activeWorkoutId,
    select: (data) => data.data,
    ...options,
  });

  // Logs still on their way to the server live in the mutation cache, which survives
  // a refetch and a reload. Reading them from there keeps an exercise "done" the whole time.
  const queued = useMutationState({
    filters: {
      mutationKey: CREATE_LOG_KEY,
      predicate: (mutation) => mutation.state.status !== "error",
    },
    select: (mutation) => ({
      variables: mutation.state.variables as CreateLogPayload | undefined,
      isPending: mutation.state.status === "pending",
      submittedAt: mutation.state.submittedAt,
    }),
  });

  const startMs = params.startOfDay.getTime();
  const endMs = params.endOfDay.getTime();

  const data = useMemo(() => {
    const saved = query.data;
    const savedClientIds = new Set(saved?.map((log) => log.clientId));

    const waiting = queued.flatMap(({ variables, isPending, submittedAt }) => {
      if (
        !variables ||
        variables.planId !== params.activePlanId ||
        variables.workoutId !== params.activeWorkoutId ||
        submittedAt < startMs ||
        submittedAt > endMs ||
        // A finished save stays in the mutation cache for a while; once the refetch has it, it is no longer extra.
        savedClientIds.has(variables.clientId)
      ) {
        return [];
      }

      const loggedAt = new Date(submittedAt).toISOString();
      const queuedLog: ILog = {
        id: variables.clientId,
        clientId: variables.clientId,
        userId: "",
        sets: variables.sets,
        rateOfPerceivedExertion: variables.rateOfPerceivedExertion,
        notes: variables.notes,
        createdAt: loggedAt,
        updatedAt: loggedAt,
        // Only the ids and the exercise name are known until the server answers.
        exerciseId: {
          id: variables.exerciseId,
          name: variables.exerciseName ?? "Exercise",
        } as IExercise,
        workoutId: { id: variables.workoutId } as IWorkout,
        planId: { id: variables.planId } as IPlan,
        pendingSync: isPending,
      };
      return [queuedLog];
    });

    return waiting.length > 0 ? [...(saved ?? []), ...waiting] : saved;
  }, [
    query.data,
    queued,
    params.activePlanId,
    params.activeWorkoutId,
    startMs,
    endMs,
  ]);

  return { ...query, data };
};

/**
 * Fetches latest logs for specific exercises.
 */
const getLatestLogs = async ({ exerciseIds }: GetLatestLogsParams) => {
  return api.get<{ data: ILog[] }>(
    `/api/logs/latest?${exerciseIds
      .map((id) => `exercise_ids=${id}`)
      .join("&")}`,
  );
};

/**
 * Hook to fetch latest logs for exercises.
 */
export const useGetLatestLogs = (
  params: GetLatestLogsParams,
  options?: Omit<
    UseQueryOptions<{ data: ILog[] }, Error, ILog[]>,
    "queryKey" | "queryFn"
  >,
) => {
  return useQuery({
    queryKey: ["latestLogs", params.exerciseIds],
    queryFn: () => getLatestLogs(params),
    enabled: params.exerciseIds.length > 0,
    select: (data) => data.data,
    ...options,
  });
};

/**
 * Fetches recently logged exercises.
 */
const getRecentLogs = async ({ limit = 2 }: GetRecentLogsParams) => {
  return api.get<{ data: ILog[] }>(
    `/api/logs?sort_by=created_at&sort_order=desc&page=1&limit=${limit}`,
  );
};

/**
 * Hook to fetch recently logged exercises.
 */
export const useGetRecentLogs = (
  params: GetRecentLogsParams = {},
  options?: Omit<
    UseQueryOptions<{ data: ILog[] }, Error, ILog[]>,
    "queryKey" | "queryFn"
  >,
) => {
  const limit = params.limit ?? 2;

  return useQuery({
    queryKey: ["recentLogs", limit],
    queryFn: () => getRecentLogs({ limit }),
    select: (data) => data.data,
    ...options,
  });
};

/**
 * Fetches exercise history.
 */
export const getExerciseHistory = async (exerciseId: string) => {
  return api.get<{ data: ILog[] }>(`/api/logs/exercise/${exerciseId}/history`);
};

/**
 * Creates a new log entry.
 */
export const createLog = async (values: CreateLogPayload) => {
  return api.post<CreateLogResponse>(
    "/api/logs",
    omit(values, "exerciseName"),
  );
};

/**
 * Updates an existing log entry.
 */
const updateLog = async ({ id, ...payload }: UpdateLogPayload) => {
  return api.patch(`/api/logs/${id}`, payload);
};

/**
 * Hook to update a log entry.
 */
export const useUpdateLog = (
  options?: Omit<
    UseMutationOptions<unknown, Error, UpdateLogPayload>,
    "mutationFn" | "onSuccess"
  > & {
    onSuccess?: () => void;
  },
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateLog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todayLogs"] });
      queryClient.invalidateQueries({ queryKey: ["latestLogs"] });
      queryClient.invalidateQueries({ queryKey: ["recentLogs"] });

      if (options?.onSuccess) {
        options.onSuccess();
      }
    },
    onError: options?.onError,
  });
};

/**
 * Hook to queue a new log entry.
 * The request, retries and cache refresh are registered once in `lib/offlineQueue`,
 * so a log queued offline still saves after a reload, when this hook is long gone.
 * Pass UI reactions to `mutate` itself.
 */
export const useCreateLog = () => {
  return useMutation<CreateLogResponse, Error, CreateLogPayload>({
    mutationKey: CREATE_LOG_KEY,
  });
};
