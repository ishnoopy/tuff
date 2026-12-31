import type { IWeightEntry } from "../models/weight-entry.model.js";
import * as userRepository from "../repositories/user.repository.js";
import * as weightEntryRepository from "../repositories/weight-entry.repository.js";
import { addDays, daysBetween } from "../utils/nutrition/dates.js";
import { roundTo } from "../utils/nutrition/macros.js";
import {
  dailyTrend,
  trendOn,
  trendStart,
  type WeighIn,
} from "../utils/nutrition/trend.js";

/** Day-to-day water swings hide the trend until about here. */
const SETTLING_DAYS = 14;

export interface WeightPoint extends WeighIn {
  trendKg: number;
}

export interface WeightHistory {
  /** Oldest first. */
  entries: WeightPoint[];
  /** Null before the first weigh-in. */
  trend: {
    kg: number;
    /** Null until the trend is a week old. */
    weekChangeKg: number | null;
    isSettling: boolean;
  } | null;
}

/** Adds the trend to a series of weigh-ins. */
export function describeWeights(weighIns: WeighIn[]): WeightHistory {
  const days = dailyTrend(weighIns);
  const last = days.at(-1);
  const start = trendStart(days);
  if (!last || !start) return { entries: [], trend: null };

  const weekAgo = addDays(last.localDate, -7);
  const before = weekAgo >= start ? trendOn(days, weekAgo) : null;
  const trendByDate = new Map(
    days.map(({ localDate, trendKg }) => [localDate, trendKg]),
  );

  return {
    entries: weighIns.map(({ localDate, weightKg }) => ({
      localDate,
      weightKg,
      trendKg: roundTo(trendByDate.get(localDate) ?? weightKg, 2),
    })),
    trend: {
      kg: roundTo(last.trendKg, 2),
      weekChangeKg: before === null ? null : roundTo(last.trendKg - before, 2),
      isSettling: daysBetween(start, last.localDate) + 1 < SETTLING_DAYS,
    },
  };
}

// Returns every weigh-in with its trend.
// Rules: the trend is recomputed from the full series, so a late weigh-in corrects the days after it.
export async function getWeightHistory(userId: string): Promise<WeightHistory> {
  return describeWeights(await weightEntryRepository.findAll(userId));
}

// Saves the weigh-in for a day and returns the new history.
// Rules: one per day, the last one wins. The profile weight follows the latest date, not the latest save.
export async function saveWeighIn(
  entry: IWeightEntry,
): Promise<WeightHistory> {
  await weightEntryRepository.upsertOne(entry);
  const weighIns = await weightEntryRepository.findAll(entry.userId);

  const latest = weighIns.at(-1);
  if (latest) {
    await userRepository.updateUser(entry.userId, { weight: latest.weightKg });
  }
  return describeWeights(weighIns);
}
