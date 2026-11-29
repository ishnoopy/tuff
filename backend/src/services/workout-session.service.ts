import * as workoutRepository from "../repositories/workout.repository.js";
import * as workoutSessionRepository from "../repositories/workout-session.repository.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";

const MAX_SESSION_MS = 24 * 60 * 60 * 1000;
const SESSION_LIST_LIMIT = 200;

// Records a finished workout session so its duration is known on every device.
// Rules: the workout must be the user's; finish must be after start and within 24 hours of it.
// Side effects: inserts the session, or updates its finish when the same start is saved again.
// Does NOT: touch exercise logs or streaks.
export async function saveWorkoutSessionService(
  payload: {
    planId: string;
    workoutId: string;
    startedAt: Date;
    finishedAt: Date;
  },
  userId: string,
) {
  const durationMs =
    payload.finishedAt.getTime() - payload.startedAt.getTime();

  if (durationMs <= 0 || durationMs > MAX_SESSION_MS) {
    throw new BadRequestError(
      "Session must finish after it starts and last under 24 hours",
    );
  }

  const workout = await workoutRepository.findById(payload.workoutId);

  if (!workout) {
    throw new NotFoundError("Workout not found");
  }

  if ((workout.userId as string) !== userId) {
    throw new BadRequestError("Unauthorized access to workout");
  }

  return await workoutSessionRepository.upsertOne({ ...payload, userId });
}

// Lists the user's most recent sessions, newest first.
// Does NOT: paginate; capped at the latest 200.
export async function listWorkoutSessionsService(userId: string) {
  return await workoutSessionRepository.findMany(userId, SESSION_LIST_LIMIT);
}
