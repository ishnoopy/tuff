import mongoose, { model } from "mongoose";
import {
  FORMULA_SEXES,
  type FormulaSex,
  GOAL_MODES,
  type GoalMode,
  type ManualTarget,
} from "../utils/nutrition/targets.js";

// What the user chose in setup. Kept apart from the user record: the coach reads
// `fitness_goal` and `activity_level` there with other meanings.

/** The latest weekly estimate of what the user burns in a day. */
export interface IExpenditure {
  /** The Monday it was made for. */
  weekStart: string;
  previousKcal: number;
  kcal: number;
  /** False while it is still the formula's guess. */
  isMeasured: boolean;
}

export interface INutritionProfile {
  userId: string;
  goalMode: GoalMode;
  ratePctPerWeek: number;
  sexForFormula: FormulaSex;
  activityFactor: number;
  bodyFatPct: number | null;
  manualTarget: ManualTarget | null;
  /** Local date setup was first saved. */
  startedOn: string;
  /** Null before the first weekly check-in. */
  expenditure: IExpenditure | null;
}

export interface INutritionProfileModel {
  user_id: mongoose.Types.ObjectId;
  goal_mode: GoalMode;
  rate_pct_per_week: number;
  sex_for_formula: FormulaSex;
  activity_factor: number;
  body_fat_pct: number | null;
  manual_target: { kcal: number; protein_g: number; fat_g: number } | null;
  started_on: string;
  expenditure: {
    week_start: string;
    previous_kcal: number;
    kcal: number;
    is_measured: boolean;
  } | null;
  created_at?: Date;
  updated_at?: Date;
}

const ManualTargetSchema = new mongoose.Schema(
  {
    kcal: { type: Number, required: true },
    protein_g: { type: Number, required: true },
    fat_g: { type: Number, required: true },
  },
  { _id: false },
);

const ExpenditureSchema = new mongoose.Schema(
  {
    week_start: { type: String, required: true },
    previous_kcal: { type: Number, required: true },
    kcal: { type: Number, required: true },
    is_measured: { type: Boolean, required: true },
  },
  { _id: false },
);

const NutritionProfileSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    goal_mode: { type: String, required: true, enum: GOAL_MODES },
    rate_pct_per_week: { type: Number, required: true },
    sex_for_formula: { type: String, required: true, enum: FORMULA_SEXES },
    activity_factor: { type: Number, required: true },
    body_fat_pct: { type: Number, default: null },
    manual_target: { type: ManualTargetSchema, default: null },
    started_on: { type: String, required: true },
    expenditure: { type: ExpenditureSchema, default: null },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

NutritionProfileSchema.index({ user_id: 1 }, { unique: true });

export default model<INutritionProfileModel>(
  "NutritionProfile",
  NutritionProfileSchema,
);
