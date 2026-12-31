import mongoose, { model } from "mongoose";

// How many AI drafts a user made on one of their local days.

export interface INutritionAiUsageModel {
  user_id: mongoose.Types.ObjectId;
  day: string;
  count: number;
  expires_at: Date;
}

const NutritionAiUsageSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  day: { type: String, required: true },
  count: { type: Number, default: 0 },
  expires_at: { type: Date, required: true },
});

NutritionAiUsageSchema.index({ user_id: 1, day: 1 }, { unique: true });
NutritionAiUsageSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export default model<INutritionAiUsageModel>(
  "NutritionAiUsage",
  NutritionAiUsageSchema,
);
