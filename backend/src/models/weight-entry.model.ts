import mongoose, { model } from "mongoose";

// One weigh-in per calendar day. The trend is worked out on read, never stored.

export interface IWeightEntry {
  userId: string;
  localDate: string;
  weightKg: number;
}

export interface IWeightEntryModel {
  user_id: mongoose.Types.ObjectId;
  local_date: string;
  weight_kg: number;
  created_at?: Date;
  updated_at?: Date;
}

const WeightEntrySchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    local_date: { type: String, required: true },
    weight_kg: { type: Number, required: true, min: 20, max: 500 },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

WeightEntrySchema.index({ user_id: 1, local_date: 1 }, { unique: true });

export default model<IWeightEntryModel>("WeightEntry", WeightEntrySchema);
