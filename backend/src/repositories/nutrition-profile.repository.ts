import NutritionProfileModel, {
  type IExpenditure,
  type INutritionProfile,
} from "../models/nutrition-profile.model.js";
import { toCamelCase, toSnakeCase } from "../utils/transformer.js";

export async function findOne(
  userId: string,
): Promise<INutritionProfile | null> {
  const doc = await NutritionProfileModel.findOne({ user_id: userId }).lean();
  if (!doc) return null;
  const profile = toCamelCase(doc) as INutritionProfile;
  // Missing on profiles saved before the first check-in existed.
  return { ...profile, expenditure: profile.expenditure ?? null };
}

/** Saves the setup. `startedOn` is kept from the first save, and the measured burn is left alone. */
export async function upsertOne({
  userId,
  startedOn,
  ...choices
}: Omit<INutritionProfile, "expenditure">): Promise<INutritionProfile> {
  const doc = await NutritionProfileModel.findOneAndUpdate(
    { user_id: userId },
    {
      $set: toSnakeCase(choices),
      $setOnInsert: { started_on: startedOn },
    },
    { new: true, upsert: true, runValidators: true },
  ).lean();
  return toCamelCase(doc) as INutritionProfile;
}

/** Saves the week's burn estimate, and drops hand-set targets when the user went back to calculated ones. */
export async function saveExpenditure(
  userId: string,
  expenditure: IExpenditure,
  clearManualTarget: boolean,
): Promise<void> {
  await NutritionProfileModel.updateOne(
    { user_id: userId },
    {
      $set: {
        expenditure: toSnakeCase(expenditure),
        ...(clearManualTarget && { manual_target: null }),
      },
    },
    { runValidators: true },
  );
}
