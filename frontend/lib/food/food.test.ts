import { amountFromTyped, firstAmount, splitQuery } from "@/lib/food/amounts";
import { rankLogAgain } from "@/lib/food/logAgain";
import { macrosFor } from "@/lib/food/macros";
import { missingMealYesterday, pickMeal } from "@/lib/food/meals";
import { applyQueue } from "@/lib/food/queuedEntries";
import { searchFoods } from "@/lib/food/search";
import type { Food, FoodLog, Meal } from "@/lib/food/types";
import { describe, expect, it } from "vitest";

const TODAY = "2026-12-31";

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

const rice = food("Rice, well-milled, boiled", {
  aliases: ["Bigas, maputi, sinaing"],
  servings: [{ label: "cup", grams: 160 }],
});

const log = (extra: Partial<FoodLog> = {}): FoodLog => {
  const grams = extra.grams ?? 100;
  return {
    clientId: "a",
    localDate: TODAY,
    meal: "lunch",
    itemType: "food",
    foodId: "rice",
    name: "Rice",
    quantity: grams,
    unitLabel: "g",
    grams,
    perHundred: rice.perHundred,
    isEstimate: false,
    loggedAt: `${extra.localDate ?? TODAY}T12:00:00.000Z`,
    ...macrosFor(rice, { quantity: grams, unitLabel: "g", grams }),
    ...extra,
  };
};

describe("typed amounts", () => {
  it.each([
    ["rice 150", 150, "g", 150],
    ["rice 1.5", 1.5, "cup", 240],
    ["rice 1,5", 1.5, "cup", 240],
    ["rice 5 g", 5, "g", 5],
  ])("%s", (query, quantity, unitLabel, grams) => {
    const { words, typed } = splitQuery(query);
    expect(words).toBe("rice");
    expect(typed && amountFromTyped(rice, typed)).toEqual({
      quantity,
      unitLabel,
      grams,
    });
  });

  it("reads a small number as grams when the food has no serving", () => {
    const { typed } = splitQuery("salt 5");
    expect(typed && amountFromTyped(food("Salt"), typed)).toMatchObject({
      unitLabel: "g",
      grams: 5,
    });
  });

  it("leaves a query without a number alone", () => {
    expect(splitQuery("chicken breast")).toEqual({
      words: "chicken breast",
      typed: null,
    });
  });

  it("starts at one serving, else 100 g", () => {
    expect(firstAmount(rice)).toMatchObject({ unitLabel: "cup", grams: 160 });
    expect(firstAmount(food("Salt"))).toMatchObject({ grams: 100 });
  });
});

describe("macrosFor", () => {
  it("matches the server's worked example", () => {
    expect(
      macrosFor(rice, { quantity: 1.5, unitLabel: "cup", grams: 240 }),
    ).toMatchObject({ kcal: 310, proteinG: 5, fatG: 0.5, carbsG: 71.3 });
  });
});

describe("pickMeal", () => {
  const at = (time: string) => new Date(`${TODAY}T${time}:00`);

  it.each<[string, Meal]>([
    ["03:59", "snack"],
    ["04:00", "breakfast"],
    ["10:30", "lunch"],
    ["15:00", "snack"],
    ["17:30", "dinner"],
    ["23:59", "dinner"],
  ])("goes by the clock at %s", (time, meal) => {
    expect(pickMeal([], TODAY, at(time))).toBe(meal);
  });

  it("stays in the meal being logged for 30 minutes", () => {
    const lunch = log({ loggedAt: at("14:50").toISOString() });
    expect(pickMeal([lunch], TODAY, at("15:10"))).toBe("lunch");
    expect(pickMeal([lunch], TODAY, at("15:21"))).toBe("snack");
  });

  it("does not carry a meal past midnight", () => {
    const lateDinner = log({
      localDate: "2026-12-30",
      meal: "dinner",
      loggedAt: new Date("2026-12-30T23:50:00").toISOString(),
    });
    expect(pickMeal([lateDinner], TODAY, at("00:05"))).toBe("snack");
  });

  it("fills the first empty meal on another day", () => {
    const breakfast = log({ localDate: "2026-12-29", meal: "breakfast" });
    expect(pickMeal([breakfast], "2026-12-29", at("20:00"))).toBe("lunch");
  });
});

describe("missingMealYesterday", () => {
  const week = Array.from({ length: 7 }, (_, i) => `2026-12-${23 + i}`);
  const dinners = week.map((localDate) => log({ localDate, meal: "dinner" }));
  const lunchOnly = log({ localDate: "2026-12-30", meal: "lunch" });

  it("asks about a usual meal", () => {
    expect(missingMealYesterday([...dinners, lunchOnly], [], TODAY)).toBe(
      "dinner",
    );
  });

  it("stays quiet once answered, when untracked, or when the meal is often skipped", () => {
    const answered = [{ localDate: "2026-12-30", isComplete: true }];
    expect(
      missingMealYesterday([...dinners, lunchOnly], answered, TODAY),
    ).toBeNull();
    expect(missingMealYesterday(dinners, [], TODAY)).toBeNull();
    expect(
      missingMealYesterday([...dinners.slice(0, 4), lunchOnly], [], TODAY),
    ).toBeNull();
  });
});

describe("rankLogAgain", () => {
  const a = log({ foodId: "A", name: "A" });
  const b = log({ foodId: "B", name: "B", localDate: "2026-12-17", meal: "dinner" });
  const names = (meal: Meal) =>
    rankLogAgain([a, b, b, b], meal, TODAY, new Map()).map((r) => r.food.name);

  it("puts the foods of this meal first", () => {
    expect(names("lunch")).toEqual(["A", "B"]);
    expect(names("dinner")).toEqual(["B", "A"]);
  });

  it("remembers the last amount per meal", () => {
    const breakfast = log({ grams: 80, meal: "breakfast", localDate: "2026-12-30" });
    const secondHelping = log({ grams: 300 });
    const [first] = rankLogAgain(
      [breakfast, secondHelping],
      "breakfast",
      TODAY,
      new Map(),
    );
    expect(first.amount.grams).toBe(80);
  });

  it("offers named quick adds and hides unnamed ones", () => {
    const quick = { itemType: "quick" as const, foodId: undefined };
    const ranked = rankLogAgain(
      [log({ ...quick, name: "Chickenjoy" }), log({ ...quick, name: "Quick add" })],
      "lunch",
      TODAY,
      new Map(),
    );
    expect(ranked.map((r) => r.food.name)).toEqual(["Chickenjoy"]);
  });
});

describe("applyQueue", () => {
  const entry = log({ grams: 2 });
  const create = { kind: "create" as const, entry, failed: false };
  const remove = { kind: "delete" as const, clientId: "a", failed: false };

  it("recomputes an edit from the values per 100 g", () => {
    const [shown] = applyQueue(
      [entry],
      [
        {
          kind: "update",
          clientId: "a",
          changes: { quantity: 200, unitLabel: "g", grams: 200 },
          failed: false,
        },
      ],
    );
    expect(shown).toMatchObject({ kcal: 258, sync: "waiting" });
  });

  it("handles create, edit, delete and undo while everything is still queued", () => {
    const edit = {
      kind: "update" as const,
      clientId: "a",
      changes: { meal: "dinner" as const },
      failed: false,
    };
    expect(applyQueue([], [create, edit])).toHaveLength(1);
    expect(applyQueue([], [create, edit, remove])).toHaveLength(0);
    expect(applyQueue([], [create, edit, remove, create])).toHaveLength(1);
  });

  it("does not show an entry twice once the server has it", () => {
    expect(applyQueue([entry], [create])).toHaveLength(1);
  });

  it("keeps a refused entry visible, and a refused delete undone", () => {
    expect(applyQueue([], [{ ...create, failed: true }])[0].sync).toBe("failed");
    expect(applyQueue([entry], [{ ...remove, failed: true }])).toHaveLength(1);
  });
});

describe("searchFoods", () => {
  const friedRice = food("Rice, fried");
  const pandesal = food("Bread, pan de sal");
  const egg = food("Egg, chicken, whole");
  const table = [friedRice, pandesal, egg, rice];
  const names = (query: string, lists = [table]) =>
    searchFoods(query, lists).map(({ name }) => name);

  it("puts staples with a serving first", () => {
    expect(names("rice")).toEqual([rice.name, friedRice.name]);
  });

  it.each([
    ["kanin", rice.name],
    ["pandesal", pandesal.name],
    ["eggs", egg.name],
    ["chi egg", egg.name],
    ["SINAING", rice.name],
  ])("finds %s", (query, name) => {
    expect(names(query)).toEqual([name]);
  });

  it("puts the user's own foods first and never repeats one", () => {
    const mine = food("Brown rice, mine");
    expect(names("rice", [[mine, rice], table])).toEqual([
      rice.name,
      mine.name,
      friedRice.name,
    ]);
  });

  it("prefers foods named after the word over foods that only mention it", () => {
    const lacatan = { ...food("Banana, lacatan"), aliases: ["Saging, lakatan"] };
    const stem = { ...food("Banana stem"), aliases: ["Ubod ng saging"] };
    const mungBean = food("Mung bean seed, green, dried");
    const bun = food("Hopyang munggo");
    const list = [[stem, lacatan, bun, mungBean]];
    expect(names("saging", list)).toEqual([lacatan.name, stem.name]);
    expect(names("monggo", list)).toEqual([mungBean.name, bun.name]);
  });

  it("ignores word order, skips USDA headings and shows a repeated USDA name once", () => {
    const usda = (name: string, id: string) =>
      food(name, { key: id, source: "usda_sr_legacy" });
    const table = [
      usda("Coconut oil", "a"),
      food("Oil, coconut"),
      usda("Salmon salad with mayonnaise", "b"),
      usda("Fish, salmon, raw", "c"),
      usda("Fish, salmon, raw", "d"),
    ];
    const names = (query: string) =>
      searchFoods(query, [table]).map(({ name }) => name);
    expect(names("coconut oil")).toEqual(["Oil, coconut", "Coconut oil"]);
    expect(
      searchFoods("banana", [[food("Banana fritter"), food("Banana, lakatan")]]),
    ).toMatchObject([{ name: "Banana, lakatan" }, { name: "Banana fritter" }]);
    expect(names("salmon")).toEqual([
      "Fish, salmon, raw",
      "Salmon salad with mayonnaise",
    ]);
  });

  it("waits for two letters", () => {
    expect(names("r")).toEqual([]);
  });
});
