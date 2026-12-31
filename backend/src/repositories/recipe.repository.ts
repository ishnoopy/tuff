import RecipeModel, { type IRecipe } from "../models/recipe.model.js";
import { toCamelCase, toSnakeCase } from "../utils/transformer.js";
import { isDuplicateKeyError } from "./duplicate-key.js";

/** The user's recipes that are still in use, newest change first. */
export async function findMany(userId: string): Promise<IRecipe[]> {
  const docs = await RecipeModel.find({ user_id: userId, archived_at: null })
    .sort({ updated_at: -1 })
    .lean();
  return toCamelCase(docs) as IRecipe[];
}

/** Creates or replaces a recipe under its device-made id. Null when the id belongs to someone else. */
export async function upsertOne(
  userId: string,
  id: string,
  values: Omit<IRecipe, "id" | "userId">,
): Promise<IRecipe | null> {
  try {
    const doc = await RecipeModel.findOneAndUpdate(
      { _id: id, user_id: userId },
      { $set: toSnakeCase(values) },
      { new: true, upsert: true, runValidators: true },
    ).lean();
    return toCamelCase(doc) as IRecipe;
  } catch (error) {
    if (isDuplicateKeyError(error)) return null;
    throw error;
  }
}

export async function archiveOne(userId: string, id: string) {
  await RecipeModel.updateOne(
    { _id: id, user_id: userId, archived_at: null },
    { $set: { archived_at: new Date() } },
  );
}
