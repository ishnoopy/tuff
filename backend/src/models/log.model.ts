import mongoose, { model } from "mongoose";

export interface ISetData {
  setNumber: number;
  reps: number;
  weight: number;
  notes?: string;
}
export interface ILog {
  id?: string;
  userId: mongoose.Schema.Types.ObjectId | string;
  planId: mongoose.Schema.Types.ObjectId | string;
  workoutId: mongoose.Schema.Types.ObjectId | string;
  exerciseId: mongoose.Schema.Types.ObjectId | string;
  sets: Array<ISetData>; // Array of set data
  rateOfPerceivedExertion?: number; // RPE: 6-10 (6=Easy, 7=Moderate, 8=Hard, 9=Very Hard, 10=Max)
  notes?: string; // General notes about the exercise performance
  /** Id the client made up for this log, so a retried save is recognised instead of stored twice. */
  clientId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

// Individual set data
export interface ISetDataModel {
  set_number: number;
  reps: number;
  weight: number; // Weight in kg
  notes?: string;
}

// Tracks actual workout session data
export interface ILogModel {
  user_id: mongoose.Schema.Types.ObjectId | string;
  plan_id: mongoose.Schema.Types.ObjectId | string;
  workout_id: mongoose.Schema.Types.ObjectId | string;
  exercise_id: mongoose.Schema.Types.ObjectId | string;
  sets: Array<ISetDataModel>; // Array of set data
  rate_of_perceived_exertion?: number; // RPE: 6-10 (6=Easy, 7=Moderate, 8=Hard, 9=Very Hard, 10=Max)
  notes?: string; // General notes about the exercise performance
  client_id?: string;
  created_at?: Date;
  updated_at?: Date;
}

const SetDataSchema = new mongoose.Schema(
  {
    set_number: { type: Number, required: true },
    reps: { type: Number, required: true },
    weight: { type: Number, required: true },
    notes: { type: String, required: false },
  },
  { _id: false },
); // _id: false to prevent creating _id for subdocuments

const LogSchema = new mongoose.Schema(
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
    exercise_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exercise",
      required: true,
    },
    sets: { type: [SetDataSchema], required: true },
    rate_of_perceived_exertion: {
      type: Number,
      required: false,
      min: 6,
      max: 10,
    },
    notes: { type: String, required: false },
    client_id: { type: String, required: false },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

// Index for efficient querying
LogSchema.index({ user_id: 1, created_at: -1 });
LogSchema.index({ user_id: 1, exercise_id: 1, created_at: -1 });
// Partial so the many logs saved before client ids existed don't collide on a missing value.
LogSchema.index(
  { user_id: 1, client_id: 1 },
  { unique: true, partialFilterExpression: { client_id: { $type: "string" } } },
);

export default model<ILogModel>("Log", LogSchema);
