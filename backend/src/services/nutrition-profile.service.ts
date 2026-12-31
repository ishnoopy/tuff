import type { INutritionProfile } from "../models/nutrition-profile.model.js";
import type { INutritionTarget } from "../models/nutrition-target.model.js";
import type { IUser } from "../models/user.model.js";
import * as nutritionProfileRepository from "../repositories/nutrition-profile.repository.js";
import * as nutritionTargetRepository from "../repositories/nutrition-target.repository.js";
import * as userRepository from "../repositories/user.repository.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";
import { roundTo } from "../utils/nutrition/macros.js";
import {
  type Body,
  calorieFloor,
  fatFloor,
  type GoalMode,
  isRateAllowed,
  maintenanceKcal,
  type ManualTarget,
  noDeficitReason,
  RATE_CHOICES,
  type TargetInputs,
  targetsFrom,
  targetsFromManual,
} from "../utils/nutrition/targets.js";
import * as weightService from "./weight.service.js";

const DEFAULT_ACTIVITY_FACTOR = 1.375;

const GOAL_BY_FITNESS_GOAL: Partial<
  Record<NonNullable<IUser["fitnessGoal"]>, GoalMode>
> = {
  fat_loss: "cut",
  hypertrophy: "lean_bulk",
  strength: "lean_bulk",
};

const FACTOR_BY_ACTIVITY: Record<NonNullable<IUser["activityLevel"]>, number> =
  {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725,
    extremely_active: 1.9,
  };

export interface SetupInput extends TargetInputs {
  localDate: string;
  manualTarget: ManualTarget | null;
}

export type SetupPrefill = Omit<
  SetupInput,
  "localDate" | "weightKg" | "heightCm" | "age" | "sexForFormula"
> & {
  weightKg: number | null;
  heightCm: number | null;
  age: number | null;
  sexForFormula: SetupInput["sexForFormula"] | null;
};

export interface NutritionSetup {
  /** False until setup is saved; `prefill` then holds the suggested answers. */
  isSetUp: boolean;
  prefill: SetupPrefill;
  /** Daily burn worked out from the user's own data. Null while the formula is all there is. */
  measuredKcal: number | null;
  /** Newest first. The target for a day is the first one that starts on or before it. */
  targets: INutritionTarget[];
}

const measuredKcal = (profile: INutritionProfile | null) =>
  profile?.expenditure?.isMeasured ? profile.expenditure.kcal : null;

function choicesFor(user: IUser, profile: INutritionProfile | null) {
  if (profile) {
    const {
      goalMode,
      ratePctPerWeek,
      sexForFormula,
      activityFactor,
      bodyFatPct,
      manualTarget,
    } = profile;
    return {
      goalMode,
      ratePctPerWeek,
      sexForFormula,
      activityFactor,
      bodyFatPct,
      manualTarget,
    };
  }

  const goalMode =
    (user.fitnessGoal && GOAL_BY_FITNESS_GOAL[user.fitnessGoal]) ?? "recomp";
  return {
    goalMode,
    ratePctPerWeek: RATE_CHOICES[goalMode][0],
    sexForFormula:
      user.gender === "male" || user.gender === "female" ? user.gender : null,
    activityFactor: user.activityLevel
      ? FACTOR_BY_ACTIVITY[user.activityLevel]
      : DEFAULT_ACTIVITY_FACTOR,
    bodyFatPct: null,
    manualTarget: null,
  };
}

// Returns the saved setup, or suggestions from the user's profile, with every target so far.
// Rules: the suggested weight is the trend, then the weight last used, then the profile's.
// Does NOT: write anything.
export async function getSetup(userId: string): Promise<NutritionSetup> {
  const [user, profile, targets, { trend }] = await Promise.all([
    userRepository.findOne({ id: userId }),
    nutritionProfileRepository.findOne(userId),
    nutritionTargetRepository.findAll(userId),
    weightService.getWeightHistory(userId),
  ]);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  return {
    isSetUp: profile !== null,
    measuredKcal: measuredKcal(profile),
    prefill: {
      ...choicesFor(user, profile),
      weightKg: trend
        ? roundTo(trend.kg, 1)
        : (targets[0]?.weightKgUsed ?? user.weight ?? null),
      heightCm: user.height ?? null,
      age: user.age ?? null,
    },
    targets,
  };
}

/** Refuses choices the screen does not offer: they would set an unsafe target. */
function assertSafe(input: SetupInput, maintenance: number) {
  if (!isRateAllowed(input)) {
    throw new BadRequestError("That pace is outside the range for this goal");
  }

  const noDeficit = noDeficitReason(input, maintenance);
  if (noDeficit && (input.goalMode === "cut" || input.ratePctPerWeek < 0)) {
    throw new BadRequestError(
      {
        age: "A calorie deficit is not available under 18",
        bmi: "A calorie deficit is not available with a BMI under 18.5",
        floor: "The calorie floor is above your maintenance, so there is no cut",
      }[noDeficit],
    );
  }

  const { manualTarget } = input;
  if (!manualTarget) return;
  const floor = calorieFloor(input.sexForFormula);
  if (manualTarget.kcal < floor) {
    throw new BadRequestError(`Calories cannot be under ${floor}`);
  }
  // 10 kcal of slack: the calculated target itself is rounded to 10.
  if (noDeficit && manualTarget.kcal < maintenance - 10) {
    throw new BadRequestError("Calories cannot be under your maintenance");
  }
  const leastFat = fatFloor(input);
  if (manualTarget.fatG < leastFat) {
    throw new BadRequestError(`Fat cannot be under ${leastFat} g`);
  }
}

function bodyOf(input: SetupInput): Body {
  const { weightKg, heightCm, age, sexForFormula, bodyFatPct } = input;
  return { weightKg, heightCm, age, sexForFormula, bodyFatPct };
}

// Saves setup and the targets it leads to, starting on `localDate`.
// Rules: the server works the targets out again; numbers shown on the device are never trusted.
// Once a check-in has measured the daily burn, that replaces the formula.
// Height and age also update the user's profile.
// Does NOT: touch fitnessGoal, gender or activityLevel, or save a weigh-in.
export async function saveSetup(
  userId: string,
  input: SetupInput,
): Promise<NutritionSetup> {
  const { goalMode, ratePctPerWeek, manualTarget, localDate } = input;
  const measured = measuredKcal(
    await nutritionProfileRepository.findOne(userId),
  );
  const maintenance = measured ?? maintenanceKcal(input);
  assertSafe(input, maintenance);

  await nutritionProfileRepository.upsertOne({
    userId,
    startedOn: localDate,
    goalMode,
    ratePctPerWeek,
    sexForFormula: input.sexForFormula,
    activityFactor: input.activityFactor,
    bodyFatPct: input.bodyFatPct,
    manualTarget,
  });
  await nutritionTargetRepository.upsertOne({
    userId,
    effectiveFrom: localDate,
    ...(manualTarget
      ? targetsFromManual(manualTarget)
      : targetsFrom(maintenance, { ...bodyOf(input), goalMode, ratePctPerWeek })
          .targets),
    maintenanceKcal: maintenance,
    basis: manualTarget ? "manual" : measured ? "measured" : "equation",
    goalMode,
    ratePctPerWeek,
    weightKgUsed: input.weightKg,
  });
  await userRepository.updateUser(userId, {
    height: input.heightCm,
    age: input.age,
  });

  return await getSetup(userId);
}
