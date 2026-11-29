import mongoose from "mongoose";
import WorkoutSessionModel, {
  type IWorkoutSession,
} from "../models/workout-session.model.js";
import { toCamelCase } from "../utils/transformer.js";

/** Inserts the session, or moves its finish time when the same start is saved again. */
export async function upsertOne(session: IWorkoutSession) {
  const doc = await WorkoutSessionModel.findOneAndUpdate(
    {
      user_id: session.userId,
      workout_id: session.workoutId,
      started_at: session.startedAt,
    },
    {
      $set: { plan_id: session.planId, finished_at: session.finishedAt },
    },
    { new: true, upsert: true },
  ).lean();
  return toCamelCase(doc) as IWorkoutSession;
}

/** The user's sessions, most recently started first. */
export async function findMany(userId: string, limit: number) {
  const docs = await WorkoutSessionModel.find({ user_id: userId })
    .sort({ started_at: -1 })
    .limit(limit)
    .lean();
  return toCamelCase(docs) as IWorkoutSession[];
}

/** The user's latest timed session of a workout that started at or after `since`. */
export async function findLatestSince(
  userId: string,
  workoutId: string,
  since: Date,
) {
  const doc = await WorkoutSessionModel.findOne({
    user_id: userId,
    workout_id: workoutId,
    started_at: mongoose.trusted({ $gte: since }),
  })
    .sort({ started_at: -1 })
    .lean();
  return doc ? (toCamelCase(doc) as IWorkoutSession) : null;
}
