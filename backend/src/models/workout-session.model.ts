import mongoose, { model } from "mongoose";

// One timed run of a workout: when the lifter pressed start and when they finished.

export interface IWorkoutSession {
  id?: string;
  userId: mongoose.Schema.Types.ObjectId | string;
  planId: mongoose.Schema.Types.ObjectId | string;
  workoutId: mongoose.Schema.Types.ObjectId | string;
  startedAt: Date;
  finishedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IWorkoutSessionModel {
  user_id: mongoose.Schema.Types.ObjectId | string;
  plan_id: mongoose.Schema.Types.ObjectId | string;
  workout_id: mongoose.Schema.Types.ObjectId | string;
  started_at: Date;
  finished_at: Date;
  created_at?: Date;
  updated_at?: Date;
}

const WorkoutSessionSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    plan_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      required: true,
    },
    workout_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workout",
      required: true,
    },
    started_at: { type: Date, required: true },
    finished_at: { type: Date, required: true },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

// A resumed workout finishes again with the same start, so the start identifies the session.
WorkoutSessionSchema.index(
  { user_id: 1, workout_id: 1, started_at: 1 },
  { unique: true },
);
WorkoutSessionSchema.index({ user_id: 1, started_at: -1 });

export default model<IWorkoutSessionModel>(
  "WorkoutSession",
  WorkoutSessionSchema,
);
