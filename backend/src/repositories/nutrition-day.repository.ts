import mongoose from "mongoose";
import NutritionDayModel, {
  type INutritionDay,
} from "../models/nutrition-day.model.js";
import { toCamelCase } from "../utils/transformer.js";

/** The user's answers from `from` to `to`, both included. */
export async function findMany(
  userId: string,
  from: string,
  to: string,
): Promise<INutritionDay[]> {
  const docs = await NutritionDayModel.find({
    user_id: userId,
    local_date: mongoose.trusted({ $gte: from, $lte: to }),
  }).lean();
  return toCamelCase(docs) as INutritionDay[];
}

/** Saves the answer for a day, replacing an earlier one. */
export async function upsertOne(day: INutritionDay): Promise<INutritionDay> {
  const doc = await NutritionDayModel.findOneAndUpdate(
    { user_id: day.userId, local_date: day.localDate },
    { $set: { is_complete: day.isComplete } },
    { new: true, upsert: true },
  ).lean();
  return toCamelCase(doc) as INutritionDay;
}
