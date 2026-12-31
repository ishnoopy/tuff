import mongoose, { model } from "mongoose";
import { GOAL_MODES, type GoalMode, type Targets } from "../utils/nutrition/targets.js";

// Targets by start date. The target for a day is the newest row that starts on or before it,
// so changing targets never rewrites how past days are judged.

/** `equation` is a formula's guess, `measured` comes from the user's own data, `manual` was typed. */
export const TARGET_BASES = ["equation", "measured", "manual"] as const;

export interface INutritionTarget extends Targets {
  userId: string;
  effectiveFrom: string;
  maintenanceKcal: number;
  basis: (typeof TARGET_BASES)[number];
  goalMode: GoalMode;
  ratePctPerWeek: number;
  weightKgUsed: number;
}

export interface INutritionTargetModel {
  user_id: mongoose.Types.ObjectId;
  effective_from: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  maintenance_kcal: number;
  basis: (typeof TARGET_BASES)[number];
  goal_mode: GoalMode;
  rate_pct_per_week: number;
  weight_kg_used: number;
  created_at?: Date;
  updated_at?: Date;
}

const NutritionTargetSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    effective_from: { type: String, required: true },
    kcal: { type: Number, required: true },
    protein_g: { type: Number, required: true },
    carbs_g: { type: Number, required: true },
    fat_g: { type: Number, required: true },
    fiber_g: { type: Number, required: true },
    maintenance_kcal: { type: Number, required: true },
    basis: { type: String, required: true, enum: TARGET_BASES },
    goal_mode: { type: String, required: true, enum: GOAL_MODES },
    rate_pct_per_week: { type: Number, required: true },
    weight_kg_used: { type: Number, required: true },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

NutritionTargetSchema.index({ user_id: 1, effective_from: -1 }, { unique: true });

export default model<INutritionTargetModel>(
  "NutritionTarget",
  NutritionTargetSchema,
);
