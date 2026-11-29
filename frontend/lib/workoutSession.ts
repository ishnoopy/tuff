import { IExercise, ILog } from "@/types";

const ACTIVE_SESSION_KEY = "activeWorkoutSession";
const LAST_SESSION_KEY = "lastWorkoutSession";
const SESSION_HISTORY_KEY = "workoutSessionHistory";
const SESSION_HISTORY_LIMIT = 60;

export interface WorkoutSession {
  planId: string;
  workoutId: string;
  /** Epoch milliseconds when the workout was started. */
  startedAt: number;
  /**
   * Exercises swapped in for this session only, keyed by the id of the workout
   * exercise they replace. The workout itself is never changed.
   */
  swaps?: Record<string, IExercise>;
}

export interface FinishedWorkoutSession extends WorkoutSession {
  /** Epoch milliseconds when the workout was finished. */
  finishedAt: number;
  /** Exercises still unlogged when the lifter finished; absent on older sessions. */
  exercisesLeft?: number;
}

export interface SessionStats {
  exerciseCount: number;
  totalSets: number;
  totalReps: number;
  /** Sum of reps × weight across every set, in kg. */
  totalVolume: number;
  /** Average rate of perceived exertion (6-10), or null when none recorded. */
  averageRpe: number | null;
  durationSeconds: number;
}

const parse = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn("Failed to parse workout session", error);
    return null;
  }
};

export function getActiveSession(): WorkoutSession | null {
  if (typeof window === "undefined") return null;
  return parse<WorkoutSession>(localStorage.getItem(ACTIVE_SESSION_KEY));
}

/**
 * Starts a session; pass `startedAt` and `swaps` to resume an earlier session
 * instead of restarting at 0:00 with the workout's own exercises.
 */
export function startSession(
  planId: string,
  workoutId: string,
  startedAt: number = Date.now(),
  swaps?: WorkoutSession["swaps"],
): WorkoutSession {
  const session: WorkoutSession = {
    planId,
    workoutId,
    startedAt,
    ...(swaps ? { swaps } : {}),
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
  }
  return session;
}

/** Replaces the active session's swaps and returns the updated session, or null when none is running. */
export function setSessionSwaps(
  swaps: NonNullable<WorkoutSession["swaps"]>,
): WorkoutSession | null {
  const active = getActiveSession();
  if (!active) return null;

  const session: WorkoutSession = { ...active, swaps };
  localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
  return session;
}

/**
 * Swaps that apply to a workout right now: the running session's, or those of
 * a session finished earlier today so its logged swaps still line up.
 */
export function getSessionSwaps(
  workoutId: string,
  active: WorkoutSession | null,
): NonNullable<WorkoutSession["swaps"]> {
  if (active?.workoutId === workoutId) return active.swaps ?? {};

  const last = getLastSession();
  const finishedToday =
    last?.workoutId === workoutId &&
    new Date(last.finishedAt).toDateString() === new Date().toDateString();
  return (finishedToday && last?.swaps) || {};
}

export function clearActiveSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACTIVE_SESSION_KEY);
}

/**
 * Stamps the active session as finished, stores it as the last session for the
 * summary screen, clears the active session, and returns it.
 */
export function finishSession(
  exercisesLeft = 0,
): FinishedWorkoutSession | null {
  const active = getActiveSession();
  if (!active) return null;

  const finished: FinishedWorkoutSession = {
    ...active,
    finishedAt: Date.now(),
    exercisesLeft,
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(LAST_SESSION_KEY, JSON.stringify(finished));
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    recordSwapStreaks(finished);
    // A resumed workout finishes twice with the same start, so the later finish replaces the earlier.
    const history = getSessionHistory().filter(
      (session) =>
        session.workoutId !== finished.workoutId ||
        session.startedAt !== finished.startedAt,
    );
    // Swaps carry whole exercises and only matter for a same-day resume, so history drops them.
    const timing: FinishedWorkoutSession = {
      planId: finished.planId,
      workoutId: finished.workoutId,
      startedAt: finished.startedAt,
      finishedAt: finished.finishedAt,
      exercisesLeft,
    };
    localStorage.setItem(
      SESSION_HISTORY_KEY,
      JSON.stringify([timing, ...history].slice(0, SESSION_HISTORY_LIMIT)),
    );
  }
  return finished;
}

const SWAP_STREAKS_KEY = "swapStreaks";

interface SwapStreak {
  standInId: string;
  /** Finished sessions in a row that made this same swap. */
  count: number;
  /** Start of the last session counted; a resumed session finishes twice and must count once. */
  lastStartedAt: number;
}

export const swapStreakKey = (workoutId: string, originalId: string) =>
  `${workoutId}:${originalId}`;

/** How many sessions running each swap has been made on this device, by `swapStreakKey`. */
export function getSwapStreaks(): Record<string, SwapStreak> {
  if (typeof window === "undefined") return {};
  return (
    parse<Record<string, SwapStreak>>(localStorage.getItem(SWAP_STREAKS_KEY)) ??
    {}
  );
}

export function clearSwapStreak(workoutId: string, originalId: string): void {
  const cleared = swapStreakKey(workoutId, originalId);
  localStorage.setItem(
    SWAP_STREAKS_KEY,
    JSON.stringify(
      Object.fromEntries(
        Object.entries(getSwapStreaks()).filter(([key]) => key !== cleared),
      ),
    ),
  );
}

/**
 * Counts a finished session's swaps toward their streaks. A different stand-in
 * restarts the count; a session that left the exercise alone ends its streak.
 */
function recordSwapStreaks(finished: FinishedWorkoutSession): void {
  const swaps = finished.swaps ?? {};
  const prefix = `${finished.workoutId}:`;
  const streaks = Object.fromEntries(
    Object.entries(getSwapStreaks()).filter(
      ([key]) =>
        !key.startsWith(prefix) || key.slice(prefix.length) in swaps,
    ),
  );

  for (const [originalId, standIn] of Object.entries(swaps)) {
    const key = swapStreakKey(finished.workoutId, originalId);
    const previous = streaks[key];
    if (previous?.lastStartedAt === finished.startedAt) continue;

    streaks[key] = {
      standInId: standIn.id,
      count: previous?.standInId === standIn.id ? previous.count + 1 : 1,
      lastStartedAt: finished.startedAt,
    };
  }

  localStorage.setItem(SWAP_STREAKS_KEY, JSON.stringify(streaks));
}

/** Finished sessions timed on this device, newest first. */
export function getSessionHistory(): FinishedWorkoutSession[] {
  if (typeof window === "undefined") return [];
  return (
    parse<FinishedWorkoutSession[]>(localStorage.getItem(SESSION_HISTORY_KEY)) ??
    []
  );
}

export function getLastSession(): FinishedWorkoutSession | null {
  if (typeof window === "undefined") return null;
  return parse<FinishedWorkoutSession>(localStorage.getItem(LAST_SESSION_KEY));
}

export function summarizeSession(
  logs: ILog[],
  durationSeconds: number,
): SessionStats {
  let totalSets = 0;
  let totalReps = 0;
  let totalVolume = 0;
  const rpeValues: number[] = [];

  for (const log of logs) {
    const sets = log.sets ?? [];
    totalSets += sets.length;
    for (const set of sets) {
      totalReps += set.reps;
      totalVolume += set.reps * set.weight;
    }
    if (typeof log.rateOfPerceivedExertion === "number") {
      rpeValues.push(log.rateOfPerceivedExertion);
    }
  }

  const averageRpe =
    rpeValues.length > 0
      ? Math.round(
          (rpeValues.reduce((sum, value) => sum + value, 0) /
            rpeValues.length) *
            10,
        ) / 10
      : null;

  return {
    exerciseCount: logs.length,
    totalSets,
    totalReps,
    totalVolume: Math.round(totalVolume),
    averageRpe,
    durationSeconds: Math.max(0, Math.floor(durationSeconds)),
  };
}

/** Formats seconds as H:MM:SS past an hour, otherwise M:SS. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(remainder)}`;
  }
  return `${minutes}:${pad(remainder)}`;
}

/** The part of a finished session needed to time a group of logs. */
export type TimedSession = Pick<
  FinishedWorkoutSession,
  "workoutId" | "startedAt" | "finishedAt"
>;

/** Where a session's duration came from; log timestamps undercount the first exercise. */
export type DurationSource = "workout_timer" | "log_timestamps";

export interface LoggedSession {
  /** Stable across refetches: local date plus workout id. */
  key: string;
  /** Local calendar date, `yyyy-MM-dd`. */
  date: string;
  workoutTitle: string;
  planTitle?: string;
  /** Exercise logs in the order they were logged. */
  logs: ILog[];
  stats: SessionStats;
  /** Null when the session was not timed and has a single log to go by. */
  durationSource: DurationSource | null;
}

const toDateKey = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Groups exercise logs into sessions: one per workout per local calendar day,
 * newest first. Duration comes from the workout timer when the session was
 * timed (saved sessions first, then this device's own copy), otherwise from
 * the span between the first and last log.
 */
export function groupLogsIntoSessions(
  logs: ILog[],
  savedSessions: TimedSession[] = [],
): LoggedSession[] {
  const history: TimedSession[] = [...savedSessions, ...getSessionHistory()];
  const groups = new Map<string, ILog[]>();

  for (const log of logs) {
    const key = `${toDateKey(new Date(log.createdAt))}:${log.workoutId?.id ?? "none"}`;
    groups.set(key, [...(groups.get(key) ?? []), log]);
  }

  return Array.from(groups.entries())
    .map(([key, groupLogs]) => {
      const ordered = [...groupLogs].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      const first = ordered[0];
      const date = key.slice(0, 10);

      const timed = history.find(
        (session) =>
          session.workoutId === first.workoutId?.id &&
          toDateKey(new Date(session.startedAt)) === date,
      );
      const logSpanSeconds =
        (new Date(ordered[ordered.length - 1].createdAt).getTime() -
          new Date(first.createdAt).getTime()) /
        1000;
      const durationSource: DurationSource | null = timed
        ? "workout_timer"
        : logSpanSeconds > 0
          ? "log_timestamps"
          : null;
      const durationSeconds = timed
        ? (timed.finishedAt - timed.startedAt) / 1000
        : logSpanSeconds;

      return {
        key,
        date,
        workoutTitle: first.workoutId?.title ?? "Workout",
        planTitle: first.planId?.title,
        logs: ordered,
        stats: summarizeSession(ordered, durationSeconds),
        durationSource,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.logs[0].createdAt).getTime() -
        new Date(a.logs[0].createdAt).getTime(),
    );
}

/** Builds the JSON a lifter pastes into an LLM: self-describing keys, units in the names. */
export function buildSessionExport(session: LoggedSession) {
  const { stats } = session;

  return {
    workout: session.workoutTitle,
    plan: session.planTitle ?? null,
    date: session.date,
    durationMinutes: session.durationSource
      ? Math.max(1, Math.round(stats.durationSeconds / 60))
      : null,
    durationSource: session.durationSource,
    averageRpe: stats.averageRpe,
    rpeScale: "6 = easy, 7 = challenging, 8 = hard, 9 = very hard, 10 = max effort",
    totals: {
      exercises: stats.exerciseCount,
      sets: stats.totalSets,
      reps: stats.totalReps,
      volumeKg: stats.totalVolume,
    },
    exercises: session.logs.map((log) => ({
      name: log.exerciseId?.name ?? "Unknown exercise",
      rpe: log.rateOfPerceivedExertion ?? null,
      notes: log.notes || null,
      sets: log.sets.map((set) => ({
        set: set.setNumber,
        reps: set.reps,
        weightKg: set.weight,
        ...(set.notes ? { notes: set.notes } : {}),
      })),
    })),
  };
}
