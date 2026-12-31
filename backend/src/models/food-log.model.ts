import mongoose, { model } from "mongoose";
import type { Macros } from "../utils/nutrition/macros.js";
import { type IMacrosModel, MacrosSchema } from "./food.model.js";

// One thing eaten. A snapshot: editing or deleting the food later never changes it.

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

export const FOOD_LOG_ITEM_TYPES = ["food", "recipe", "quick"] as const;
export type FoodLogItemType = (typeof FOOD_LOG_ITEM_TYPES)[number];

export interface IFoodLog extends Macros {
  id?: string;
  userId: string;
  /** Made on the device, so a retried save is recognised and not stored twice. */
  clientId: string;
  localDate: string;
  meal: Meal;
  itemType: FoodLogItemType;
  foodId?: string;
  recipeId?: string;
  name: string;
  brand?: string;
  quantity: number;
  unitLabel: string;
  /** Null when the weight is unknown: quick adds and recipe servings. */
  grams: number | null;
  /** Exactly one of these is set. Macros are always worked out from it, never from the rounded totals. */
  perHundred?: Macros;
  perServing?: Macros;
  isEstimate: boolean;
  loggedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IFoodLogModel extends IMacrosModel {
  user_id: mongoose.Types.ObjectId;
  client_id: string;
  local_date: string;
  meal: Meal;
  item_type: FoodLogItemType;
  food_id?: mongoose.Types.ObjectId;
  recipe_id?: mongoose.Types.ObjectId;
  name: string;
  brand?: string;
  quantity: number;
  unit_label: string;
  grams: number | null;
  per_hundred?: IMacrosModel;
  per_serving?: IMacrosModel;
  is_estimate: boolean;
  logged_at: Date;
  created_at?: Date;
  updated_at?: Date;
}

const FoodLogSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    client_id: { type: String, required: true },
    local_date: { type: String, required: true },
    meal: { type: String, required: true, enum: MEALS },
    item_type: { type: String, required: true, enum: FOOD_LOG_ITEM_TYPES },
    food_id: { type: mongoose.Schema.Types.ObjectId, ref: "Food" },
    recipe_id: { type: mongoose.Schema.Types.ObjectId, ref: "Recipe" },
    name: { type: String, required: true },
    brand: { type: String },
    quantity: { type: Number, required: true },
    unit_label: { type: String, required: true },
    grams: { type: Number, default: null },
    per_hundred: { type: MacrosSchema },
    per_serving: { type: MacrosSchema },
    kcal: { type: Number, required: true },
    protein_g: { type: Number, required: true },
    carbs_g: { type: Number, required: true },
    fat_g: { type: Number, required: true },
    fiber_g: { type: Number, default: null },
    is_estimate: { type: Boolean, default: false },
    logged_at: { type: Date, required: true },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

FoodLogSchema.index({ user_id: 1, client_id: 1 }, { unique: true });
FoodLogSchema.index({ user_id: 1, local_date: 1, logged_at: 1 });

export default model<IFoodLogModel>("FoodLog", FoodLogSchema);
