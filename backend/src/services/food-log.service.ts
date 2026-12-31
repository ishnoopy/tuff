import type { IFoodLog } from "../models/food-log.model.js";
import * as foodLogRepository from "../repositories/food-log.repository.js";
import * as nutritionDayRepository from "../repositories/nutrition-day.repository.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";
import { daysBetween } from "../utils/nutrition/dates.js";
import {
  type Macros,
  multiplyMacros,
  roundMacros,
} from "../utils/nutrition/macros.js";
import { MAX_ENTRY_KCAL } from "../utils/nutrition/schemas.js";

const MAX_RANGE_DAYS = 92;

export type NewFoodLog = Omit<IFoodLog, "id" | "userId" | keyof Macros>;

export type FoodLogChanges = Partial<
  Pick<
    IFoodLog,
    | "localDate"
    | "meal"
    | "quantity"
    | "unitLabel"
    | "grams"
    | "name"
    | "perServing"
  >
>;

type Amount = Pick<
  IFoodLog,
  "quantity" | "grams" | "perHundred" | "perServing"
>;

/** Works out an entry's totals from its stored per-100 g or per-serving values. */
function totalsFor({ quantity, grams, perHundred, perServing }: Amount) {
  let totals: Macros;
  if (perHundred && grams) {
    totals = multiplyMacros(perHundred, grams / 100);
  } else if (perServing) {
    totals = multiplyMacros(perServing, quantity);
  } else {
    throw new BadRequestError(
      "An entry needs grams with values per 100 g, or values per serving",
    );
  }

  if (totals.kcal > MAX_ENTRY_KCAL) {
    throw new BadRequestError(
      `One entry can be at most ${MAX_ENTRY_KCAL} kcal`,
    );
  }
  return roundMacros(totals);
}

// Lists entries and "was that everything?" answers for a date range.
// Rules: at most 92 days at once.
export async function listFoodLogs(userId: string, from: string, to: string) {
  const days = daysBetween(from, to);
  if (days < 0 || days > MAX_RANGE_DAYS) {
    throw new BadRequestError(`Range must be 0 to ${MAX_RANGE_DAYS} days`);
  }

  const [entries, answeredDays] = await Promise.all([
    foodLogRepository.findMany(userId, from, to),
    nutritionDayRepository.findMany(userId, from, to),
  ]);
  return { entries, days: answeredDays };
}

// Saves an entry once, however many times the device sends it.
// Rules: totals are worked out here from the values sent with the entry.
// Does NOT: check that the food still exists; an entry queued offline must land even if the food did not.
export async function createFoodLog(userId: string, log: NewFoodLog) {
  const inserted = await foodLogRepository.insertOne({
    ...log,
    ...totalsFor(log),
    userId,
  });
  if (inserted) return inserted;

  const stored = await foodLogRepository.findByClientId(userId, log.clientId);
  if (!stored) {
    throw new NotFoundError("Entry was deleted");
  }
  return stored;
}

// Changes the amount, meal, date, or a quick add's own values.
// Rules: totals come from the stored per-100 g values, so repeated edits never drift.
// Name and values can change only on a quick add; other entries keep what was logged.
export async function updateFoodLog(
  userId: string,
  clientId: string,
  changes: FoodLogChanges,
) {
  const stored = await foodLogRepository.findByClientId(userId, clientId);
  if (!stored) {
    throw new NotFoundError("Entry not found");
  }
  if (
    stored.itemType !== "quick" &&
    (changes.name !== undefined || changes.perServing !== undefined)
  ) {
    throw new BadRequestError("Only a quick add can change its name or values");
  }

  const updated = await foodLogRepository.updateByClientId(userId, clientId, {
    ...changes,
    ...totalsFor({ ...stored, ...changes }),
  });
  if (!updated) {
    throw new NotFoundError("Entry not found");
  }
  return updated;
}

// Deletes an entry. Safe to repeat: a missing entry is not an error.
export async function deleteFoodLog(userId: string, clientId: string) {
  await foodLogRepository.deleteByClientId(userId, clientId);
}

// Stores whether a day has everything the user ate.
export async function answerDay(
  userId: string,
  localDate: string,
  isComplete: boolean,
) {
  return await nutritionDayRepository.upsertOne({
    userId,
    localDate,
    isComplete,
  });
}
