import mongoose from "mongoose";
import FoodLogModel, { type IFoodLog } from "../models/food-log.model.js";
import { toCamelCase, toSnakeCase } from "../utils/transformer.js";
import { isDuplicateKeyError } from "./duplicate-key.js";

/** The user's entries from `from` to `to`, both included, oldest first. */
export async function findMany(
  userId: string,
  from: string,
  to: string,
): Promise<IFoodLog[]> {
  const docs = await FoodLogModel.find({
    user_id: userId,
    local_date: mongoose.trusted({ $gte: from, $lte: to }),
  })
    .sort({ local_date: 1, logged_at: 1 })
    .lean();
  return toCamelCase(docs) as IFoodLog[];
}

/** One entry by the id the device gave it, or null. */
export async function findByClientId(
  userId: string,
  clientId: string,
): Promise<IFoodLog | null> {
  const doc = await FoodLogModel.findOne({
    user_id: userId,
    client_id: clientId,
  }).lean();
  return doc ? (toCamelCase(doc) as IFoodLog) : null;
}

/** Stores an entry. Returns null when that `clientId` is already stored, so the caller can answer a retry. */
export async function insertOne(log: IFoodLog): Promise<IFoodLog | null> {
  try {
    const doc = await FoodLogModel.create(toSnakeCase(log));
    return toCamelCase(doc.toObject()) as IFoodLog;
  } catch (error) {
    if (isDuplicateKeyError(error)) return null;
    throw error;
  }
}

/** Changes an entry; null when the user has none with that id. */
export async function updateByClientId(
  userId: string,
  clientId: string,
  changes: Partial<IFoodLog>,
): Promise<IFoodLog | null> {
  const doc = await FoodLogModel.findOneAndUpdate(
    { user_id: userId, client_id: clientId },
    { $set: toSnakeCase(changes) },
    { new: true, runValidators: true },
  ).lean();
  return doc ? (toCamelCase(doc) as IFoodLog) : null;
}

/** Removes an entry if it exists. */
export async function deleteByClientId(userId: string, clientId: string) {
  await FoodLogModel.deleteOne({ user_id: userId, client_id: clientId });
}
