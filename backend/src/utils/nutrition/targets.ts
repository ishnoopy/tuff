// Daily targets from body numbers and a goal. Pure, with no imports: this file exists twice,
// `backend/src/utils/nutrition/targets.ts` and `frontend/lib/food/targets.ts`, so the setup screen
// can recompute as the user types. A frontend test fails when the two differ.

export const GOAL_MODES = ["cut", "lean_bulk", "recomp"] as const;
export type GoalMode = (typeof GOAL_MODES)[number];

export const FORMULA_SEXES = ["male", "female", "none"] as const;
export type FormulaSex = (typeof FORMULA_SEXES)[number];

export const ACTIVITY_FACTORS = [1.2, 1.375, 1.55, 1.725, 1.9] as const;

/** Percent of body weight per week, signed. The first of each is the default. */
export const RATE_CHOICES: Record<GoalMode, readonly number[]> = {
  cut: [-0.5, -0.25, -0.75, -1],
  lean_bulk: [0.25, 0.1],
  recomp: [0, -0.25],
};

const RATE_LIMITS: Record<GoalMode, readonly [min: number, max: number]> = {
  cut: [-1, -0.25],
  lean_bulk: [0.1, 0.25],
  recomp: [-0.25, 0],
};

export interface Body {
  weightKg: number;
  heightCm: number;
  age: number;
  sexForFormula: FormulaSex;
  bodyFatPct: number | null;
}

export interface Goal {
  goalMode: GoalMode;
  ratePctPerWeek: number;
}

export interface TargetInputs extends Body, Goal {
  activityFactor: number;
}

export interface Targets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

/** What held the calories above the chosen pace. */
export type TargetGuard = "none" | "deficit_cap" | "floor";

export interface ManualTarget {
  kcal: number;
  proteinG: number;
  fatG: number;
}

/** Energy in one kg of body weight. */
export const KCAL_PER_KG = 7700;
const MAX_DEFICIT = 0.25;
const ADULT_AGE = 18;
const LOWEST_CUT_BMI = 18.5;
const FAT_FLOOR_PER_KG = 0.5;

const roundTo = (value: number, step: number) =>
  Math.floor(value / step + 0.5) * step;

const bmiOf = ({ weightKg, heightCm }: Pick<Body, "weightKg" | "heightCm">) =>
  weightKg / (heightCm / 100) ** 2;

/** Weight used for protein and fat, capped at BMI 30 so heavy users do not get absurd grams. */
const referenceWeight = ({
  weightKg,
  heightCm,
}: Pick<Body, "weightKg" | "heightCm">) =>
  Math.min(weightKg, 30 * (heightCm / 100) ** 2);

/** Resting burn: Cunningham when body fat is known, otherwise Mifflin-St Jeor. */
export function restingKcal(body: Body): number {
  if (body.bodyFatPct !== null) {
    return 500 + 22 * body.weightKg * (1 - body.bodyFatPct / 100);
  }
  const constant = { male: 5, female: -161, none: -78 }[body.sexForFormula];
  return (
    10 * body.weightKg + 6.25 * body.heightCm - 5 * body.age + constant
  );
}

/** Estimated daily burn before there is any data to measure it. */
export const maintenanceKcal = (inputs: Body & { activityFactor: number }) =>
  roundTo(restingKcal(inputs) * inputs.activityFactor, 1);

/** The app never sets a target below this. */
export const calorieFloor = (sex: FormulaSex) =>
  sex === "female" ? 1200 : 1500;

/** Least fat a hand-set target may have, rounded up to 5 g. */
export const fatFloor = (body: Pick<Body, "weightKg" | "heightCm">) =>
  Math.ceil((FAT_FLOOR_PER_KG * referenceWeight(body)) / 5) * 5;

export type NoDeficitReason = "age" | "bmi" | "floor";

/** Why eating below maintenance is not offered, or null when it is. */
export function noDeficitReason(
  body: Body,
  maintenance: number,
): NoDeficitReason | null {
  if (body.age < ADULT_AGE) return "age";
  if (bmiOf(body) < LOWEST_CUT_BMI) return "bmi";
  if (calorieFloor(body.sexForFormula) >= maintenance) return "floor";
  return null;
}

export const isRateAllowed = ({ goalMode, ratePctPerWeek }: Goal) => {
  const [min, max] = RATE_LIMITS[goalMode];
  return ratePctPerWeek >= min && ratePctPerWeek <= max;
};

/** Calories are the authority. Rounding the macros to 5 g can leave them up to 10 kcal apart; that is expected. */
function withCarbs(kcal: number, proteinG: number, fatG: number): Targets {
  return {
    kcal,
    proteinG,
    fatG,
    carbsG: Math.max(0, roundTo((kcal - 4 * proteinG - 9 * fatG) / 4, 5)),
    fiberG: roundTo((14 * kcal) / 1000, 1),
  };
}

/** Turns daily burn and a goal into targets. `maintenance` is the formula's estimate or a measured one. */
export function targetsFrom(
  maintenance: number,
  { goalMode, ratePctPerWeek, ...body }: Body & Goal,
): { targets: Targets; guard: TargetGuard } {
  let kcal =
    maintenance + ((ratePctPerWeek / 100) * body.weightKg * KCAL_PER_KG) / 7;
  let guard: TargetGuard = "none";

  if (ratePctPerWeek < 0) {
    const floor = calorieFloor(body.sexForFormula);
    const cap = (1 - MAX_DEFICIT) * maintenance;
    if (kcal < Math.max(floor, cap)) {
      guard = floor >= cap ? "floor" : "deficit_cap";
      kcal = Math.max(floor, cap);
    }
  }

  const reference = referenceWeight(body);
  const targets = withCarbs(
    roundTo(kcal, 10),
    roundTo((goalMode === "cut" ? 2.2 : 2) * reference, 5),
    roundTo(0.8 * reference, 5),
  );
  return { targets, guard };
}

/** Targets the user set by hand; carbs take what is left. */
export const targetsFromManual = ({ kcal, proteinG, fatG }: ManualTarget) =>
  withCarbs(kcal, proteinG, fatG);
