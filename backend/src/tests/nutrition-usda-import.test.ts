import { describe, expect, it } from "vitest";
import { cleanText, mapUsdaFood } from "../scripts/import-usda-foods.js";

const nutrients = (values: Record<number, number>) =>
  Object.entries(values).map(([id, amount]) => ({
    amount,
    nutrient: { id: Number(id) },
  }));

const broccoli = {
  fdcId: 747447,
  dataType: "Foundation",
  description: "Broccoli, raw",
  ndbNumber: 11090,
  foodCategory: { description: "Vegetables and Vegetable Products" },
  foodNutrients: nutrients({
    1003: 2.57,
    1004: 0.34,
    1005: 6.27,
    1062: 163,
    2047: 39,
    2048: 31,
  }),
  foodPortions: [
    {
      amount: 1,
      measureUnit: { name: "cup" },
      modifier: "chopped",
      gramWeight: 76,
      sequenceNumber: 2,
    },
    {
      amount: 1,
      measureUnit: { name: "RACC" },
      gramWeight: 85,
      sequenceNumber: 1,
    },
  ],
};

describe("mapUsdaFood", () => {
  it("reads Foundation energy from the Atwater rows and never from kJ", () => {
    expect(mapUsdaFood(broccoli)).toMatchObject({
      doc: {
        source: "usda_foundation",
        source_id: "11090",
        per_hundred: { kcal: 39, protein_g: 2.57, fiber_g: null },
        servings: [
          { label: "serving", grams: 85 },
          { label: "cup, chopped", grams: 76 },
        ],
      },
    });
  });

  it("works the energy out when the food states none, and skips a food without a macro", () => {
    const noEnergy = nutrients({ 1003: 10, 1004: 1, 1005: 20 });
    expect(
      mapUsdaFood({ ...broccoli, foodNutrients: noEnergy }),
    ).toMatchObject({ doc: { per_hundred: { kcal: 129 } } });
    expect(
      mapUsdaFood({ ...broccoli, foodNutrients: noEnergy.slice(1) }),
    ).toEqual({ skip: "missing macro" });
  });

  it("turns an SR Legacy portion into the weight of one unit", () => {
    const mapped = mapUsdaFood({
      ...broccoli,
      dataType: "SR Legacy",
      foodPortions: [
        {
          amount: 2,
          measureUnit: { name: "undetermined" },
          modifier: "tablespoon",
          gramWeight: 33.9,
        },
      ],
    });
    expect(mapped).toMatchObject({
      doc: { servings: [{ label: "tablespoon", grams: 17 }] },
    });
  });

  it("keys FNDDS foods by food code and drops its filler portions", () => {
    const mapped = mapUsdaFood({
      ...broccoli,
      dataType: "Survey (FNDDS)",
      ndbNumber: undefined,
      foodCode: 72201100,
      description: "Broccoli, NS as to form, cooked",
      foodPortions: [
        { portionDescription: "Quantity not specified", gramWeight: 90 },
        { portionDescription: "1 cup, NFS", gramWeight: 160 },
        { portionDescription: "1 stalk", gramWeight: 0 },
      ],
    });
    expect(mapped).toMatchObject({
      doc: {
        source_id: "72201100",
        name: "Broccoli, any form, cooked",
        servings: [{ label: "cup", grams: 160 }],
      },
    });
  });
});

describe("cleanText", () => {
  it("removes shorthand only as whole words", () => {
    expect(cleanText("Milk, NFS")).toBe("Milk");
    expect(cleanText("Beans, NS as to type")).toBe("Beans, any type");
    expect(cleanText("NSFW")).toBe("NSFW");
  });
});
