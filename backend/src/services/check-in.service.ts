import _ from "lodash";
import type { IExpenditure } from "../models/nutrition-profile.model.js";
import * as foodLogRepository from "../repositories/food-log.repository.js";
import * as nutritionDayRepository from "../repositories/nutrition-day.repository.js";
import * as nutritionProfileRepository from "../repositories/nutrition-profile.repository.js";
import * as nutritionTargetRepository from "../repositories/nutrition-target.repository.js";
import * as userRepository from "../repositories/user.repository.js";
import * as weightEntryRepository from "../repositories/weight-entry.repository.js";
import { BadRequestError } from "../utils/errors.js";
import { addDays, daysBetween, weekStart } from "../utils/nutrition/dates.js";
import {
  type DayIntake,
  type HoldReason,
  type JudgedDay,
  judgeDays,
  weeklyUpdate,
} from "../utils/nutrition/expenditure.js";
import { roundTo } from "../utils/nutrition/macros.js";
import {
  type Body,
  noDeficitReason,
  type Targets,
  targetsFrom,
} from "../utils/nutrition/targets.js";
import { dailyTrend, trendOn, trendStart } from "../utils/nutrition/trend.js";

/** Smaller moves are noise, and would change the target a little every Monday. */
const MIN_TARGET_CHANGE_KCAL = 50;
/** The 21 days that count, and enough before them to know which meals are usual. */
const HISTORY_DAYS = 42;

export interface CheckIn {
  /** The Monday it is computed for; it covers the seven days before. */
  weekStart: string;
  /** Already answered. One check-in a week, so the estimate moves once. */
  isRecorded: boolean;
  lastWeek: {
    completeDays: number;
    weighIns: number;
    /** Averages over the complete days; null without any. */
    kcal: number | null;
    proteinG: number | null;
    trendKg: number;
    trendChangeKg: number;
    trendChangePct: number;
    goalPct: number;
  };
  /** Low days nobody has explained yet. */
  daysToReview: { localDate: string; kcal: number }[];
  estimate: {
    previousKcal: number;
    kcal: number;
    /** Weeks of data behind it, up to 3. */
    weeks: number;
    holdReason: HoldReason | null;
  };
  /** Targets were typed by hand, so they only change when the user switches back. */
  isManual: boolean;
  currentTargets: Targets;
  /** Null when nothing worth changing came out. */
  newTargets: Targets | null;
}

function sumByDay(
  logs: Awaited<ReturnType<typeof foodLogRepository.findMany>>,
): DayIntake[] {
  const days = new Map<string, DayIntake>();
  for (const { localDate, kcal, proteinG, meal } of logs) {
    const day = days.get(localDate) ?? {
      localDate,
      kcal: 0,
      proteinG: 0,
      meals: new Set(),
    };
    day.kcal += kcal;
    day.proteinG += proteinG;
    day.meals.add(meal);
    days.set(localDate, day);
  }
  return [...days.values()];
}

const mean = (days: JudgedDay[], key: "kcal" | "proteinG") =>
  days.length > 0
    ? Math.round(days.reduce((sum, day) => sum + day[key], 0) / days.length)
    : null;

const pickTargets = (target: Targets): Targets =>
  _.pick(target, ["kcal", "proteinG", "carbsG", "fatG", "fiberG"]);

/** Losing weight stops being safe under a BMI of 18.5 or the age of 18, even when it was fine at setup. */
function safeRate(body: Body, maintenance: number, rate: number): number {
  const reason = noDeficitReason(body, maintenance);
  return rate < 0 && (reason === "bmi" || reason === "age") ? 0 : rate;
}

async function compute(userId: string, localDate: string) {
  const monday = weekStart(localDate);
  const lastMonday = addDays(monday, -7);
  const from = addDays(monday, -HISTORY_DAYS);
  const sunday = addDays(monday, -1);

  const [user, profile, targets, allWeighIns, logs, answers] =
    await Promise.all([
      userRepository.findOne({ id: userId }),
      nutritionProfileRepository.findOne(userId),
      nutritionTargetRepository.findAll(userId),
      weightEntryRepository.findAll(userId),
      foodLogRepository.findMany(userId, from, sunday),
      nutritionDayRepository.findMany(userId, from, sunday),
    ]);
  const [current] = targets;
  if (!profile || !current) return null;

  // As of that Monday, whenever it is opened: later weigh-ins belong to the next one.
  const weighIns = allWeighIns.filter((entry) => entry.localDate <= monday);
  const trend = dailyTrend(weighIns);
  const stretch = trendStart(trend);
  const start =
    stretch &&
    weighIns.find(
      (entry) =>
        entry.localDate >= stretch && entry.localDate >= profile.startedOn,
    )?.localDate;
  if (!start || daysBetween(start, monday) < 7) return null;

  if (!user?.height || !user.age) {
    throw new BadRequestError("Add your height and age in Goal and targets");
  }

  const weightOn = (date: string) => trendOn(trend, date) ?? 0;
  const targetKcalOn = (date: string) =>
    (targets.find(({ effectiveFrom }) => effectiveFrom <= date) ?? current)
      .kcal;
  const days = judgeDays(
    sumByDay(logs),
    new Map(answers.map((answer) => [answer.localDate, answer.isComplete])),
    targetKcalOn,
  );
  const lastWeekDays = days.filter((day) => day.localDate >= lastMonday);
  const completeDays = lastWeekDays.filter((day) => day.isComplete);

  // A second look at the same week starts from where the first one did, so it cannot step twice.
  const saved = profile.expenditure;
  const recorded = saved?.weekStart === monday ? saved : null;
  const previousKcal =
    recorded?.previousKcal ??
    (saved?.isMeasured ? saved.kcal : current.maintenanceKcal);

  const weighInDates = weighIns.map((entry) => entry.localDate);
  const update = weeklyUpdate({
    monday,
    start,
    previousKcal,
    days,
    trendOn: weightOn,
    weighInDates,
  });
  const kcal = recorded?.kcal ?? update.kcal;
  const expenditure: IExpenditure = {
    weekStart: monday,
    previousKcal,
    kcal,
    isMeasured:
      saved?.isMeasured || (update.holdReason === null && update.trust > 0),
  };

  const weightKg = weightOn(monday);
  const body: Body = {
    weightKg,
    heightCm: user.height,
    age: user.age,
    sexForFormula: profile.sexForFormula,
    bodyFatPct: profile.bodyFatPct,
  };
  const { goalMode } = profile;
  const ratePctPerWeek = safeRate(body, kcal, profile.ratePctPerWeek);
  const candidate = targetsFrom(kcal, {
    ...body,
    goalMode,
    ratePctPerWeek,
  }).targets;
  const isManual = profile.manualTarget !== null;
  const isWorthChanging =
    update.holdReason === null &&
    (isManual ||
      Math.abs(candidate.kcal - current.kcal) >= MIN_TARGET_CHANGE_KCAL);

  const trendChangeKg = weightKg - weightOn(lastMonday);
  const checkIn: CheckIn = {
    weekStart: monday,
    isRecorded: recorded !== null,
    lastWeek: {
      completeDays: completeDays.length,
      weighIns: weighInDates.filter(
        (date) => date > lastMonday && date <= monday,
      ).length,
      kcal: mean(completeDays, "kcal"),
      proteinG: mean(completeDays, "proteinG"),
      trendKg: roundTo(weightKg, 2),
      trendChangeKg: roundTo(trendChangeKg, 2),
      trendChangePct: roundTo(
        (trendChangeKg / weightOn(lastMonday)) * 100,
        2,
      ),
      goalPct: ratePctPerWeek,
    },
    daysToReview: lastWeekDays
      .filter((day) => !day.isComplete && !day.isAnswered)
      .map((day) => ({
        localDate: day.localDate,
        kcal: Math.round(day.kcal),
      })),
    estimate: {
      previousKcal,
      kcal,
      weeks: Math.min(3, Math.floor(daysBetween(start, monday) / 7)),
      holdReason: update.holdReason,
    },
    isManual,
    currentTargets: pickTargets(current),
    newTargets: recorded || !isWorthChanging ? null : candidate,
  };
  return { checkIn, expenditure, goalMode, ratePctPerWeek, weightKg };
}

// Returns this week's check-in: last week's averages, the new burn estimate and the targets it leads to.
// Rules: computed as of Monday, however late in the week it is opened.
// Null before setup, and until a week has passed since the first weigh-in (or since a two-week gap).
// Does NOT: write anything.
export async function getCheckIn(
  userId: string,
  localDate: string,
): Promise<CheckIn | null> {
  return (await compute(userId, localDate))?.checkIn ?? null;
}

// Records this week's check-in and, when the user asked for them, starts the new targets today.
// Rules: everything is computed again here; numbers shown on the device are never trusted.
// The estimate is saved whether or not the targets change. A week that is already recorded stays as it is.
// Taking new targets while on manual ones switches back to calculated.
export async function saveCheckIn(
  userId: string,
  localDate: string,
  useNewTargets: boolean,
): Promise<CheckIn> {
  const result = await compute(userId, localDate);
  if (!result) {
    throw new BadRequestError("There is no check-in this week yet");
  }
  const { checkIn, expenditure, goalMode, ratePctPerWeek, weightKg } = result;
  if (checkIn.isRecorded) return checkIn;

  const newTargets = useNewTargets ? checkIn.newTargets : null;
  // Targets first. If the second save fails, trying again finds nothing left to change and records the week.
  if (newTargets) {
    await nutritionTargetRepository.upsertOne({
      userId,
      effectiveFrom: localDate,
      ...newTargets,
      maintenanceKcal: expenditure.kcal,
      basis: expenditure.isMeasured ? "measured" : "equation",
      goalMode,
      ratePctPerWeek,
      weightKgUsed: roundTo(weightKg, 2),
    });
  }
  await nutritionProfileRepository.saveExpenditure(
    userId,
    expenditure,
    newTargets !== null,
  );
  return {
    ...checkIn,
    isRecorded: true,
    isManual: checkIn.isManual && !newTargets,
    currentTargets: newTargets ?? checkIn.currentTargets,
    newTargets: null,
  };
}
