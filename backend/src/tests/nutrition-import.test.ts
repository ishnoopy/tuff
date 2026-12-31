import { describe, expect, it } from "vitest";
import { assertWritable, hostsOf } from "../scripts/food-import.js";
import {
  expandAbbreviations,
  mapPhilfctFood,
  withRawState,
} from "../scripts/import-philfct-foods.js";
import { addDays, isLocalDate, weekStart } from "../utils/nutrition/dates.js";

const cookedRice = {
  id: "A020",
  name: "Rice, well-milled, boiled",
  food_group: "Cereals and Products",
  alternative_name: "Bigas, maputi, sinaing",
  edible_portion_pct: 100,
  nutrients: [
    { key: "protein_g", value: 2.1 },
    { key: "total_fat_g", value: 0.2 },
    { key: "carbohydrate_total_g", value: 29.7 },
    { key: "fiber_total_dietary_g", value: null },
  ],
  measurements: [{ key: "energy_calculated_kcal", value: 129 }],
};

describe("mapPhilfctFood", () => {
  it("maps cooked rice with its cup measure", () => {
    expect(mapPhilfctFood(cookedRice)).toMatchObject({
      doc: {
        source_id: "A020",
        aliases: ["Bigas, maputi, sinaing"],
        per_hundred: {
          kcal: 129,
          protein_g: 2.1,
          carbs_g: 29.7,
          fat_g: 0.2,
          fiber_g: null,
        },
        servings: [
          { label: "cup", grams: 160 },
          { label: "½ cup", grams: 80 },
        ],
      },
    });
  });

  it("marks raw meat, fish and rice, and nothing that is ready to eat", () => {
    expect(withRawState("F084", "Chicken breast")).toBe("Chicken breast, raw");
    expect(withRawState("G100", "Milkfish")).toBe("Milkfish, raw");
    expect(withRawState("A019", "Rice, well-milled")).toBe(
      "Rice, well-milled, raw",
    );
    for (const [id, name] of [
      ["A020", "Rice, well-milled, boiled"],
      ["A080", "Rice, crispies"],
      ["F148", "Pork belly, broiled"],
      ["F222", "Chicken nugget"],
      ["G161", "Fish ball"],
      ["E010", "Banana, lacatan"],
    ]) {
      expect(withRawState(id, name)).toBe(name);
    }
  });

  it("skips a food with no energy instead of storing 0 kcal", () => {
    expect(mapPhilfctFood({ ...cookedRice, measurements: [] })).toEqual({
      skip: "no energy",
    });
  });

  it("reads N/A as no other name", () => {
    expect(
      mapPhilfctFood({ ...cookedRice, alternative_name: "N/A" }),
    ).toMatchObject({ doc: { aliases: [] } });
  });
});

describe("expandAbbreviations", () => {
  it.each([
    ["Tuna flakes, in veg oil, cnd", "Tuna flakes, in vegetable oil, canned"],
    ["Bread, w/ margarine & sugar", "Bread, with margarine & sugar"],
    ["Coffee, soybean, w/o seed coat", "Coffee, soybean, without seed coat"],
    ["Choc drnk", "Chocolate drink"],
  ])("%s", (short, full) => {
    expect(expandAbbreviations(short)).toBe(full);
  });
});

describe("remote database guard", () => {
  const atlas = "mongodb+srv://user:p%40ss@cluster0.example.net/tuff?w=1";

  it("reads the host behind credentials", () => {
    expect(hostsOf(atlas)).toEqual(["cluster0.example.net"]);
    expect(hostsOf("mongodb://u:p@localhost:27017/fitcheck?x=1")).toEqual([
      "localhost",
    ]);
  });

  it("blocks a remote write unless it is allowed", () => {
    expect(() => assertWritable(hostsOf(atlas), false)).toThrow("not local");
    expect(() => assertWritable(hostsOf(atlas), true)).not.toThrow();
    expect(() => assertWritable(["localhost"], false)).not.toThrow();
  });

  it("blocks a set of hosts when only one is remote", () => {
    expect(() =>
      assertWritable(hostsOf("mongodb://localhost,db.example.net/x"), false),
    ).toThrow("db.example.net");
  });
});

describe("local dates", () => {
  it("rejects days that do not exist", () => {
    expect(isLocalDate("2026-02-30")).toBe(false);
    expect(isLocalDate("2028-02-29")).toBe(true);
  });

  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    // 2026-12-31 is a Thursday.
    expect(weekStart("2026-12-31")).toBe("2026-12-28");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
  });
});
