import WeightEntryModel, {
  type IWeightEntry,
} from "../models/weight-entry.model.js";
import { toCamelCase } from "../utils/transformer.js";

/** Every weigh-in, oldest first. The trend needs the whole series, and a year is 365 small rows. */
export async function findAll(userId: string): Promise<IWeightEntry[]> {
  const docs = await WeightEntryModel.find({ user_id: userId })
    .sort({ local_date: 1 })
    .lean();
  return toCamelCase(docs) as IWeightEntry[];
}

/** Saves the weigh-in for a day, replacing an earlier one. */
export async function upsertOne(entry: IWeightEntry): Promise<IWeightEntry> {
  const doc = await WeightEntryModel.findOneAndUpdate(
    { user_id: entry.userId, local_date: entry.localDate },
    { $set: { weight_kg: entry.weightKg } },
    { new: true, upsert: true, runValidators: true },
  ).lean();
  return toCamelCase(doc) as IWeightEntry;
}
