import { beforeEach, describe, expect, it, vi } from "vitest";
import type { INutritionProfile } from "../models/nutrition-profile.model.js";
import type { INutritionTarget } from "../models/nutrition-target.model.js";
import { getCheckIn, saveCheckIn } from "../services/check-in.service.js";
import { addDays } from "../utils/nutrition/dates.js";
import { weeklyUpdate } from "../utils/nutrition/expenditure.js";

// The three-week example of the spec (appendix-product.md 7.5), through the real service
// with in-memory repositories.

const DAY_0 = "2027-01-04";
const day = (offset: number) => addDays(DAY_0, offset);

const WEIGHTS = [
  80.0, 79.6, 79.8, 79.3, 79.4, null, 79.0,
  79.2, 78.9, 79.1, 78.7, 78.8, null, null,
  78.6, 78.4, 78.7, 78.3, 78.2, 78.4, 78.0,
  78.1,
];
const INTAKE = [
  2250, 2310, 2190, 2400, 2280, null, 2650,
  2230, 2180, 1150, 2300, 2260, 2900, null,
  2210, 2240, 2330, 2150, 2280, 2500, 2190,
];
const MEALS = ["breakfast", "lunch", "dinner"] as const;

const store = vi.hoisted(() => ({
  profile: null as unknown as INutritionProfile,
  targets: [] as INutritionTarget[],
  logs: [] as { localDate: string; kcal: number; proteinG: number; meal: string }[],
  answers: [] as { localDate: string; isComplete: boolean }[],
  weighIns: [] as { localDate: string; weightKg: number }[],
}));

vi.mock("../repositories/user.repository.js", () => ({
  findOne: async () => ({ height: 175, age: 30 }),
}));
vi.mock("../repositories/weight-entry.repository.js", () => ({
  findAll: async () => store.weighIns,
}));
vi.mock("../repositories/food-log.repository.js", () => ({
  findMany: async (_id: string, from: string, to: string) =>
    store.logs.filter((l) => l.localDate >= from && l.localDate <= to),
}));
vi.mock("../repositories/nutrition-day.repository.js", () => ({
  findMany: async () => store.answers,
}));
vi.mock("../repositories/nutrition-profile.repository.js", () => ({
  findOne: async () => store.profile,
  saveExpenditure: async (
    _id: string,
    expenditure: INutritionProfile["expenditure"],
    clearManual: boolean,
  ) => {
    store.profile = {
      ...store.profile,
      expenditure,
      ...(clearManual && { manualTarget: null }),
    };
  },
}));
vi.mock("../repositories/nutrition-target.repository.js", () => ({
  findAll: async () => store.targets,
  upsertOne: async (target: INutritionTarget) => {
    store.targets = [
      target,
      ...store.targets.filter((t) => t.effectiveFrom !== target.effectiveFrom),
    ];
  },
}));

const mealsOn = (localDate: string, kcal: number, meals: readonly string[] = MEALS) =>
  meals.map((meal) => ({
    localDate,
    kcal: kcal / meals.length,
    proteinG: 170 / meals.length,
    meal,
  }));

beforeEach(() => {
  store.profile = {
    userId: "user",
    goalMode: "cut",
    ratePctPerWeek: -0.5,
    sexForFormula: "male",
    activityFactor: 1.55,
    bodyFatPct: null,
    manualTarget: null,
    startedOn: DAY_0,
    expenditure: null,
  };
  store.targets = [
    {
      userId: "user",
      effectiveFrom: DAY_0,
      kcal: 2270,
      proteinG: 175,
      carbsG: 245,
      fatG: 65,
      fiberG: 32,
      maintenanceKcal: 2711,
      basis: "equation",
      goalMode: "cut",
      ratePctPerWeek: -0.5,
      weightKgUsed: 80,
    },
  ];
  store.weighIns = WEIGHTS.flatMap((weightKg, i) =>
    weightKg === null ? [] : [{ localDate: day(i), weightKg }],
  );
  store.logs = INTAKE.flatMap((kcal, i) =>
    kcal === null ? [] : mealsOn(day(i), kcal),
  );
  store.answers = [{ localDate: day(17), isComplete: false }];
});

const accept = (offset: number) => saveCheckIn("user", day(offset), true);

describe("weekly check-in", () => {
  it("follows the three-week example, and only changes targets in week 3", async () => {
    expect(await getCheckIn("user", day(6))).toBeNull();

    const first = await accept(7);
    expect(first.estimate).toMatchObject({ kcal: 2711, weeks: 1, holdReason: null });
    expect(first.lastWeek.completeDays).toBe(6);

    const second = await accept(14);
    expect(second.estimate.kcal).toBe(2735);
    expect(store.targets).toHaveLength(1);

    // Opened on Thursday: same numbers as on Monday, new targets from Thursday on.
    store.weighIns.push({ localDate: day(23), weightKg: 90 });
    const third = await getCheckIn("user", day(24));
    expect(third).toMatchObject({
      weekStart: day(21),
      estimate: { previousKcal: 2735, kcal: 2773, weeks: 3 },
      newTargets: { kcal: 2340, proteinG: 175, fatG: 65, carbsG: 265 },
      lastWeek: { trendKg: 78.7, trendChangeKg: -0.48, trendChangePct: -0.6 },
    });
    await accept(24);
    expect(store.targets[0]).toMatchObject({
      effectiveFrom: day(24),
      kcal: 2340,
      maintenanceKcal: 2773,
      basis: "measured",
    });
  });

  it("steps once when the same week is sent twice", async () => {
    await accept(14);
    await accept(21);
    const again = await accept(21);
    expect(again).toMatchObject({
      isRecorded: true,
      newTargets: null,
      estimate: { kcal: 2773 },
    });
    expect(store.profile.expenditure?.kcal).toBe(2773);
  });

  it("keeps the estimate but not the targets when the user declines", async () => {
    await accept(14);
    await saveCheckIn("user", day(21), false);
    expect(store.profile.expenditure?.kcal).toBe(2773);
    expect(store.targets).toHaveLength(1);
  });

  it("holds with fewer than 4 full days", async () => {
    await accept(14);
    store.logs = store.logs.filter(
      ({ localDate }) => ![day(14), day(15), day(18)].includes(localDate),
    );
    const held = await accept(21);
    expect(held.lastWeek.completeDays).toBe(3);
    expect(held.estimate).toMatchObject({ kcal: 2735, holdReason: "few_days" });
    expect(store.targets).toHaveLength(1);
  });

  it("asks about a low day, and counts it once confirmed", async () => {
    expect((await getCheckIn("user", day(14)))?.daysToReview).toEqual([
      { localDate: day(9), kcal: 1150 },
    ]);
    store.answers.push({ localDate: day(9), isComplete: true });
    const confirmed = await getCheckIn("user", day(14));
    expect(confirmed?.estimate.kcal).toBe(2710);
    expect(confirmed?.newTargets).toBeNull();
  });

  it("does not count a day at 69% of target when the usual dinner is missing", async () => {
    store.logs = store.logs.filter(({ localDate }) => localDate !== day(12));
    store.logs.push(...mealsOn(day(12), 1566, ["breakfast", "lunch"]));
    const before = await getCheckIn("user", day(14));
    expect(before?.lastWeek.completeDays).toBe(4);
    expect(before?.daysToReview.map((d) => d.localDate)).toContain(day(12));

    store.answers.push({ localDate: day(12), isComplete: true });
    expect((await getCheckIn("user", day(14)))?.lastWeek.completeDays).toBe(5);
  });

  it("leaves manual targets alone until the user switches back", async () => {
    store.profile.manualTarget = { kcal: 2500, proteinG: 160, fatG: 70 };
    store.targets[0] = { ...store.targets[0], kcal: 2500, basis: "manual" };
    await saveCheckIn("user", day(14), false);
    expect(store.targets[0].kcal).toBe(2500);
    expect(store.profile.expenditure?.kcal).toBe(2735);

    const switched = await saveCheckIn("user", day(21), true);
    expect(switched.isManual).toBe(false);
    expect(store.profile.manualTarget).toBeNull();
    expect(store.targets[0].kcal).toBe(2340);
  });

  it("stops aiming for weight loss once the BMI is under 18.5", async () => {
    store.weighIns = store.weighIns.map((w) => ({ ...w, weightKg: w.weightKg - 26 }));
    const checkIn = await getCheckIn("user", day(21));
    expect(checkIn?.lastWeek.goalPct).toBe(0);
    expect(checkIn?.newTargets?.kcal).toBeGreaterThan(2600);
  });

  it("never moves more than 150 kcal in a week", () => {
    const days = Array.from({ length: 21 }, (_, i) => ({
      localDate: day(i),
      kcal: 3100,
      proteinG: 0,
      meals: new Set(MEALS),
      isComplete: true,
      isAnswered: false,
    }));
    expect(
      weeklyUpdate({
        monday: day(21),
        start: DAY_0,
        previousKcal: 2700,
        days,
        trendOn: () => 80,
        weighInDates: [day(21)],
      }).kcal,
    ).toBe(2850);
  });
});
