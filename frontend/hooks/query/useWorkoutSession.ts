import { api } from "@/lib/api";
import type {
  FinishedWorkoutSession,
  TimedSession,
} from "@/lib/workoutSession";
import { useMutation, useQuery } from "@tanstack/react-query";

interface WorkoutSessionResponse {
  workoutId: string;
  startedAt: string;
  finishedAt: string;
}

/** Key the offline queue registers its defaults under. */
export const SAVE_WORKOUT_SESSION_KEY = ["saveWorkoutSession"] as const;

/** Saves a finished session; saving the same start again just moves its finish time. */
export const saveWorkoutSession = (session: FinishedWorkoutSession) =>
  api.post("/api/workout-sessions", {
    planId: session.planId,
    workoutId: session.workoutId,
    startedAt: new Date(session.startedAt).toISOString(),
    finishedAt: new Date(session.finishedAt).toISOString(),
  });

/** Hook to fetch the lifter's timed sessions from every device, newest first. */
export const useGetWorkoutSessions = () => {
  return useQuery({
    queryKey: ["workoutSessions"],
    queryFn: () =>
      api.get<{ data: WorkoutSessionResponse[] }>("/api/workout-sessions"),
    select: (response): TimedSession[] =>
      response.data.map((session) => ({
        workoutId: session.workoutId,
        startedAt: new Date(session.startedAt).getTime(),
        finishedAt: new Date(session.finishedAt).getTime(),
      })),
  });
};

/**
 * Hook to save a finished session to the server.
 * The request and its retries are registered in `lib/offlineQueue`, so a session
 * finished with no signal is sent once the connection is back.
 */
export const useSaveWorkoutSession = () => {
  return useMutation<unknown, Error, FinishedWorkoutSession>({
    mutationKey: SAVE_WORKOUT_SESSION_KEY,
  });
};
