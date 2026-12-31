import NutritionAiUsageModel from "../models/nutrition-ai-usage.model.js";
import { isDuplicateKeyError } from "./duplicate-key.js";

const KEEP_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function findCount(userId: string, day: string): Promise<number> {
  const doc = await NutritionAiUsageModel.findOne({
    user_id: userId,
    day,
  }).lean();
  return doc?.count ?? 0;
}

/** Adds to the day's count and returns the new total. One atomic step, so parallel calls each see their own. */
export async function addToCount(
  userId: string,
  day: string,
  amount: number,
): Promise<number> {
  const add = () =>
    NutritionAiUsageModel.findOneAndUpdate(
      { user_id: userId, day },
      {
        $inc: { count: amount },
        $setOnInsert: { expires_at: new Date(Date.now() + KEEP_DAYS * DAY_MS) },
      },
      { upsert: true, new: true },
    ).lean();
  try {
    return (await add()).count;
  } catch (error) {
    // Two first calls of the day both tried to insert; the row exists now.
    if (isDuplicateKeyError(error)) return (await add()).count;
    throw error;
  }
}
