import NutritionTargetModel, {
  type INutritionTarget,
} from "../models/nutrition-target.model.js";
import { toCamelCase, toSnakeCase } from "../utils/transformer.js";

/** Every target the user has had, newest first. At most one a day, and usually one a week. */
export async function findAll(userId: string): Promise<INutritionTarget[]> {
  const docs = await NutritionTargetModel.find({ user_id: userId })
    .sort({ effective_from: -1 })
    .lean();
  return toCamelCase(docs) as INutritionTarget[];
}

/** Saves the targets starting on a date, replacing any set earlier that day. */
export async function upsertOne({
  userId,
  effectiveFrom,
  ...target
}: INutritionTarget): Promise<INutritionTarget> {
  const doc = await NutritionTargetModel.findOneAndUpdate(
    { user_id: userId, effective_from: effectiveFrom },
    { $set: toSnakeCase(target) },
    { new: true, upsert: true, runValidators: true },
  ).lean();
  return toCamelCase(doc) as INutritionTarget;
}
