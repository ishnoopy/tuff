import { describe, expect, it } from "vitest";
import { describeWeights } from "../services/weight.service.js";
import { addDays } from "../utils/nutrition/dates.js";
import {
  fatFloor,
  maintenanceKcal,
  noDeficitReason,
  type TargetInputs,
  targetsFrom,
  targetsFromManual,
} from "../utils/nutrition/targets.js";
import { dailyTrend, trendStart } from "../utils/nutrition/trend.js";

const bulker: TargetInputs = {
  sexForFormula: "male",
  age: 28,
  heightCm: 172,
  weightKg: 72,
  bodyFatPct: null,
  activityFactor: 1.55,
  goalMode: "lean_bulk",
  ratePctPerWeek: 0.25,
};
const cutter: TargetInputs = {
  ...bulker,
  age: 30,
  heightCm: 175,
  weightKg: 80,
  goalMode: "cut",
  ratePctPerWeek: -0.5,
};

describe("targetsFrom", () => {
  // The worked setups in docs/specs/nutrition/appendix-product.md, section 1.5.
  it.each<[string, TargetInputs, number, number[], string]>([
    ["A lean bulk", bulker, 2573, [2770, 145, 60, 415, 39], "none"],
    [
      "A2 slow bulk",
      { ...bulker, ratePctPerWeek: 0.1 },
      2573,
      [2650, 145, 60, 385, 37],
      "none",
    ],
    ["B cut", cutter, 2711, [2270, 175, 65, 245, 32], "none"],
    [
      "B2 cut with body fat",
      { ...cutter, bodyFatPct: 15 },
      3094,
      [2650, 175, 65, 340, 37],
      "none",
    ],
    [
      "C hard cut",
      { ...cutter, ratePctPerWeek: -1 },
      2711,
      [2030, 175, 65, 185, 28],
      "deficit_cap",
    ],
    [
      "D small cut",
      {
        ...cutter,
        sexForFormula: "female",
        heightCm: 155,
        weightKg: 50,
        activityFactor: 1.2,
      },
      1389,
      [1200, 110, 40, 100, 17],
      "floor",
    ],
    [
      "E recomp",
      {
        ...cutter,
        sexForFormula: "none",
        age: 35,
        heightCm: 168,
        weightKg: 68,
        activityFactor: 1.375,
        goalMode: "recomp",
        ratePctPerWeek: 0,
      },
      2031,
      [2030, 135, 55, 250, 28],
      "none",
    ],
    [
      "F heavy cut",
      {
        ...cutter,
        age: 35,
        weightKg: 120,
        activityFactor: 1.375,
        ratePctPerWeek: -0.75,
      },
      2920,
      [2190, 200, 75, 180, 31],
      "deficit_cap",
    ],
  ])("%s", (_name, inputs, maintenance, expected, guard) => {
    expect(maintenanceKcal(inputs)).toBe(maintenance);
    const result = targetsFrom(maintenance, inputs);
    const { kcal, proteinG, fatG, carbsG, fiberG } = result.targets;
    expect([kcal, proteinG, fatG, carbsG, fiberG]).toEqual(expected);
    expect(result.guard).toBe(guard);
  });

  it("gives hand-set targets the carbs that are left", () => {
    expect(
      targetsFromManual({ kcal: 2400, proteinG: 180, fatG: 70 }),
    ).toMatchObject({ kcal: 2400, carbsG: 265 });
    expect(fatFloor(cutter)).toBe(40);
  });

  it("offers no deficit to minors, the underweight, or below the floor", () => {
    expect(noDeficitReason({ ...cutter, age: 17 }, 2711)).toBe("age");
    expect(noDeficitReason({ ...cutter, weightKg: 56 }, 2300)).toBe("bmi");
    expect(noDeficitReason(cutter, 1480)).toBe("floor");
    expect(noDeficitReason(cutter, 2711)).toBeNull();
  });
});

describe("dailyTrend", () => {
  const start = "2026-01-01";
  const series = (weights: (number | null)[]) =>
    weights.flatMap((weightKg, day) =>
      weightKg === null ? [] : [{ localDate: addDays(start, day), weightKg }],
    );
  const rounded = (weights: (number | null)[]) =>
    dailyTrend(series(weights)).map(({ trendKg }) => trendKg.toFixed(2));

  it("fills a missed day on the line between its neighbours", () => {
    expect(
      rounded([80.0, 79.6, 79.8, 79.3, 79.4, null, 79.0, 79.2]),
    ).toEqual([
      "80.00",
      "79.96",
      "79.94",
      "79.88",
      "79.83",
      "79.77",
      "79.69",
      "79.64",
    ]);
  });

  it("starts again after 14 empty days, but not after 13", () => {
    const gap = (days: number) => [80, 80, ...Array(days).fill(null), 76];
    expect(trendStart(dailyTrend(series(gap(14))))).toBe(addDays(start, 16));
    expect(rounded(gap(14)).at(-1)).toBe("76.00");
    expect(trendStart(dailyTrend(series(gap(13))))).toBe(start);
  });

  it("reports the week's change only once the trend is a week old", () => {
    const daily = Array.from({ length: 14 }, (_, day) => 80 - day * 0.1);
    expect(describeWeights(series(daily.slice(0, 7))).trend).toMatchObject({
      weekChangeKg: null,
      isSettling: true,
    });
    const { trend } = describeWeights(series(daily));
    expect(trend?.isSettling).toBe(false);
    expect(trend?.weekChangeKg).toBeLessThan(0);
  });
});
