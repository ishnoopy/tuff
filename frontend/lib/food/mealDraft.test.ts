import {
  type DraftItem,
  isMealText,
  matchDraft,
  toLog,
} from "@/lib/food/mealDraft";
import { sumMacros, macrosFor } from "@/lib/food/macros";
import type { Food } from "@/lib/food/types";
import { describe, expect, it } from "vitest";

const food = (name: string, extra: Partial<Food> = {}): Food => ({
  key: `food:${name}`,
  itemType: "food",
  id: name,
  source: "philfct",
  name,
  aliases: [],
  perHundred: { kcal: 129, proteinG: 2.1, carbsG: 29.7, fatG: 0.2, fiberG: 0.4 },
  servings: [],
  ediblePct: 100,
  isEstimate: false,
  ...extra,
});

const item = (name: string, extra: Partial<DraftItem> = {}): DraftItem => ({
  name,
  searchNames: [name],
  grams: 158,
  quantity: 158,
  unit: "g",
  confidence: "high",
  perHundred: { kcal: 200, proteinG: 10, carbsG: 20, fatG: 8, fiberG: null },
  ...extra,
});

const table = [
  food("Rice, boiled", { servings: [{ label: "cup", grams: 160 }] }),
  food("Chicken breast, raw"),
];

describe("isMealText", () => {
  it("tells a meal from a search with one amount", () => {
    expect(isMealText("200 g chicken breast, 1 cup rice")).toBe(true);
    expect(isMealText("2 eggs 150 g rice")).toBe(true);
    expect(isMealText("rice 150")).toBe(false);
    expect(isMealText("rice 1,5")).toBe(false);
  });
});

describe("matchDraft", () => {
  it("uses the food's own cup, and the weight when there is no unit", () => {
    const [rice, chicken] = matchDraft(
      [
        item("rice", { quantity: 1, unit: "cups" }),
        item("chicken breast", {
          grams: 200,
          searchNames: ["chicken breast grilled", "chicken breast"],
        }),
      ],
      [],
      table,
    );
    expect(rice.amount).toEqual({ quantity: 1, unitLabel: "cup", grams: 160 });
    expect(chicken.food?.name).toBe("Chicken breast, raw");
    expect(chicken.amount.grams).toBe(200);
  });

  it("prefers the user's own food, but only when it is the same thing", () => {
    const mine = [food("Rice bowl with egg"), food("Whey Gold")];
    const names = matchDraft([item("plain rice", { searchNames: ["rice"] }), item("whey")], mine, table)
      .map((row) => row.food?.name);
    expect(names).toEqual(["Rice, boiled", "Whey Gold"]);
  });

  it("uses the estimate to choose between foods with the same name", () => {
    const perHundred = { kcal: 202, proteinG: 21, carbsG: 2, fatG: 12, fiberG: 0 };
    const chicken = [
      food("Chicken breast, grilled with sauce", { perHundred }),
      food("Chicken breast, grilled without any sauce", {
        perHundred: { ...perHundred, kcal: 176, proteinG: 30 },
      }),
    ];
    const pick = (kcal: number, proteinG: number) =>
      matchDraft(
        [item("chicken breast grilled", { perHundred: { ...perHundred, kcal, proteinG } })],
        [],
        chicken,
      )[0].food?.name;
    expect(pick(165, 31)).toBe("Chicken breast, grilled without any sauce");
    expect(pick(700, 5)).toBe("Chicken breast, grilled with sauce");
  });

  it("falls back to the model's estimate, logged as a flagged quick add", () => {
    const rows = matchDraft([item("taho", { grams: 250 })], [], table);
    const [logged] = toLog(rows);
    expect(logged.food).toMatchObject({ itemType: "quick", isEstimate: true });
    expect(macrosFor(logged.food, logged.amount).kcal).toBe(500);
  });

  it("logs nothing for an item with no food and no estimate", () => {
    const rows = matchDraft([item("taho", { perHundred: null })], [], table);
    expect(rows[0].food).toBeNull();
    expect(sumMacros(toLog(rows).map((r) => macrosFor(r.food, r.amount))).kcal).toBe(0);
  });
});
