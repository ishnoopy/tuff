import mongoose, { model } from "mongoose";
import type { Macros } from "../utils/nutrition/macros.js";

// Shared foods from public tables (no owner) and each user's own foods, in one collection.

export const FOOD_SOURCES = [
  "philfct",
  "usda_foundation",
  "usda_sr_legacy",
  "usda_fndds",
  "custom",
] as const;

export type FoodSource = (typeof FOOD_SOURCES)[number];

export interface IServing {
  label: string;
  grams: number;
}

export interface IFood {
  id?: string;
  source: FoodSource;
  /** Stable key inside the source, so a re-import updates in place. Unset for custom foods. */
  sourceId?: string;
  ownerId?: string;
  name: string;
  brand?: string;
  aliases: string[];
  category?: string;
  perHundred: Macros;
  servings: IServing[];
  /** Share left after bone, shell or peel. Only recipes use it. */
  ediblePct: number;
  isEstimate?: boolean;
  archivedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IMacrosModel {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
}

export interface IFoodModel {
  source: FoodSource;
  source_id?: string;
  owner_id?: mongoose.Types.ObjectId;
  name: string;
  brand?: string;
  aliases: string[];
  category?: string;
  per_hundred: IMacrosModel;
  servings: IServing[];
  edible_pct: number;
  is_estimate?: boolean;
  archived_at?: Date | null;
  created_at?: Date;
  updated_at?: Date;
}

/** The macro block embedded wherever nutrition values are stored. */
export const MacrosSchema = new mongoose.Schema(
  {
    kcal: { type: Number, required: true },
    protein_g: { type: Number, required: true },
    carbs_g: { type: Number, required: true },
    fat_g: { type: Number, required: true },
    fiber_g: { type: Number, default: null },
  },
  { _id: false },
);

const ServingSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    grams: { type: Number, required: true },
  },
  { _id: false },
);

const FoodSchema = new mongoose.Schema(
  {
    source: { type: String, required: true, enum: FOOD_SOURCES },
    source_id: { type: String },
    owner_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    brand: { type: String, trim: true, maxlength: 80 },
    aliases: { type: [String], default: [] },
    category: { type: String },
    per_hundred: { type: MacrosSchema, required: true },
    servings: { type: [ServingSchema], default: [] },
    edible_pct: { type: Number, default: 100 },
    is_estimate: { type: Boolean, default: false },
    archived_at: { type: Date },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

// Partial: custom foods have no source id and must not collide on its absence.
FoodSchema.index(
  { source: 1, source_id: 1 },
  {
    unique: true,
    partialFilterExpression: { source_id: { $type: "string" } },
  },
);
FoodSchema.index({ owner_id: 1, updated_at: -1 });

export default model<IFoodModel>("Food", FoodSchema);
