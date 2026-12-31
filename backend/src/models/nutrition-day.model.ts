import mongoose, { model } from "mongoose";

// The user's own answer to "was that everything?" for a past day. No row means they were not asked or did not answer.

export interface INutritionDay {
  userId: string;
  localDate: string;
  isComplete: boolean;
}

export interface INutritionDayModel {
  user_id: mongoose.Types.ObjectId;
  local_date: string;
  is_complete: boolean;
  created_at?: Date;
  updated_at?: Date;
}

const NutritionDaySchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    local_date: { type: String, required: true },
    is_complete: { type: Boolean, required: true },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

NutritionDaySchema.index({ user_id: 1, local_date: 1 }, { unique: true });

export default model<INutritionDayModel>("NutritionDay", NutritionDaySchema);
