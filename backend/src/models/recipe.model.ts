import mongoose, { model } from "mongoose";
import type { Macros } from "../utils/nutrition/macros.js";
import { type IMacrosModel, MacrosSchema } from "./food.model.js";

// A dish cooked from weighed ingredients. Only what was entered is stored;
// the device works out the values per 100 g cooked, in `lib/food/recipe.ts`.

/** What the cooked weight covers: the whole pot, or the drained solids of a soup. */
export const YIELD_KINDS = ["all", "solids"] as const;
export type YieldKind = (typeof YIELD_KINDS)[number];

export interface IRecipeIngredient {
  foodId: string;
  name: string;
  /** As weighed, bone and peel included when `ediblePct` is under 100. */
  grams: number;
  ediblePct: number;
  /** The food's values when the recipe was saved. */
  perHundred: Macros;
  isEstimate: boolean;
}

export interface IRecipe {
  id?: string;
  userId?: string;
  name: string;
  ingredients: IRecipeIngredient[];
  waterAddedG: number;
  yieldKind: YieldKind;
  /** Without the pot. Null when it was not weighed. */
  cookedWeightG: number | null;
  /** Remembered so the next batch can be weighed in the same pot. */
  potWeightG: number | null;
  /** How many equal servings it makes. */
  servings: number | null;
  archivedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IRecipeModel {
  user_id: mongoose.Types.ObjectId;
  name: string;
  ingredients: {
    food_id: mongoose.Types.ObjectId;
    name: string;
    grams: number;
    edible_pct: number;
    per_hundred: IMacrosModel;
    is_estimate: boolean;
  }[];
  water_added_g: number;
  yield_kind: YieldKind;
  cooked_weight_g: number | null;
  pot_weight_g: number | null;
  servings: number | null;
  archived_at?: Date | null;
  created_at?: Date;
  updated_at?: Date;
}

const IngredientSchema = new mongoose.Schema(
  {
    food_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Food",
      required: true,
    },
    name: { type: String, required: true },
    grams: { type: Number, required: true },
    edible_pct: { type: Number, default: 100 },
    per_hundred: { type: MacrosSchema, required: true },
    is_estimate: { type: Boolean, default: false },
  },
  { _id: false },
);

const RecipeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    ingredients: { type: [IngredientSchema], required: true },
    water_added_g: { type: Number, default: 0 },
    yield_kind: { type: String, enum: YIELD_KINDS, default: "all" },
    cooked_weight_g: { type: Number, default: null },
    pot_weight_g: { type: Number, default: null },
    servings: { type: Number, default: null },
    archived_at: { type: Date },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

RecipeSchema.index({ user_id: 1, updated_at: -1 });

export default model<IRecipeModel>("Recipe", RecipeSchema);
