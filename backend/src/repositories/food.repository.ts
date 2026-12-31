import FoodModel, { type IFood } from "../models/food.model.js";
import { toCamelCase, toSnakeCase } from "../utils/transformer.js";
import { isDuplicateKeyError } from "./duplicate-key.js";

/** Shared foods only; a missing owner is what marks them. */
const SHARED = { owner_id: null, archived_at: null };

/** How many shared foods there are and when one last changed: enough to tell whether a device's copy is current. */
export async function findSharedState() {
  const [count, newest] = await Promise.all([
    FoodModel.countDocuments(SHARED),
    FoodModel.findOne(SHARED)
      .sort({ updated_at: -1 })
      .select("updated_at")
      .lean(),
  ]);
  return { count, updatedAt: newest?.updated_at ?? null };
}

/** Every shared food, in a stable order. */
export async function findShared(): Promise<IFood[]> {
  const docs = await FoodModel.find(SHARED)
    .sort({ source: 1, source_id: 1 })
    .lean();
  return toCamelCase(docs) as IFood[];
}

/** The user's own foods that are still in use, newest change first. */
export async function findOwn(userId: string): Promise<IFood[]> {
  const docs = await FoodModel.find({ owner_id: userId, archived_at: null })
    .sort({ updated_at: -1 })
    .lean();
  return toCamelCase(docs) as IFood[];
}

/** One of the user's own foods, archived or not. */
export async function findOwnById(
  userId: string,
  id: string,
): Promise<IFood | null> {
  const doc = await FoodModel.findOne({ _id: id, owner_id: userId }).lean();
  return doc ? (toCamelCase(doc) as IFood) : null;
}

/** Stores a food under its device-made id. Returns null when the id is already stored. */
export async function insertOwn(
  userId: string,
  food: Pick<IFood, "id" | "name" | "perHundred"> & Partial<IFood>,
): Promise<IFood | null> {
  try {
    const doc = await FoodModel.create({
      ...toSnakeCase(food),
      source: "custom",
      owner_id: userId,
    });
    return toCamelCase(doc.toObject()) as IFood;
  } catch (error) {
    if (isDuplicateKeyError(error)) return null;
    throw error;
  }
}

/** Changes one of the user's own foods; null when there is none with that id. */
export async function updateOwn(
  userId: string,
  id: string,
  values: Partial<IFood>,
): Promise<IFood | null> {
  const doc = await FoodModel.findOneAndUpdate(
    { _id: id, owner_id: userId, archived_at: null },
    { $set: toSnakeCase(values) },
    { new: true, runValidators: true },
  ).lean();
  return doc ? (toCamelCase(doc) as IFood) : null;
}

export async function archiveOwn(userId: string, id: string) {
  await FoodModel.updateOne(
    { _id: id, owner_id: userId, archived_at: null },
    { $set: { archived_at: new Date() } },
  );
}
