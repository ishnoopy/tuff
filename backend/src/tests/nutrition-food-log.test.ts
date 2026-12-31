import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as foodLogRepo from "../repositories/food-log.repository.js";
import {
  createFoodLog,
  type NewFoodLog,
  updateFoodLog,
} from "../services/food-log.service.js";

vi.mock("../repositories/food-log.repository.js", () => ({
  findByClientId: vi.fn(),
  insertOne: vi.fn(),
  updateByClientId: vi.fn(),
}));
vi.mock("../repositories/nutrition-day.repository.js", () => ({}));

const USER_ID = "6936810d0589536bab9e11b6";
const COOKED_RICE = {
  kcal: 129,
  proteinG: 2.1,
  carbsG: 29.7,
  fatG: 0.2,
  fiberG: 0.4,
};

const riceLog = (grams: number): NewFoodLog => ({
  clientId: "0b8f8f43-3b0f-4b8e-9d0b-0d6f7a1f2c3d",
  localDate: "2026-12-31",
  meal: "lunch",
  itemType: "food",
  name: "Rice, well-milled, boiled",
  quantity: grams,
  unitLabel: "g",
  grams,
  perHundred: COOKED_RICE,
  isEstimate: false,
  loggedAt: new Date("2026-12-31T04:00:00Z"),
});

const mocked = (fn: unknown) => fn as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  mocked(foodLogRepo.insertOne).mockImplementation(async (log) => log);
  mocked(foodLogRepo.updateByClientId).mockImplementation(
    async (_user, _id, changes) => changes,
  );
});

describe("createFoodLog", () => {
  it("works out totals from the values per 100 g", async () => {
    expect(await createFoodLog(USER_ID, riceLog(240))).toMatchObject({
      kcal: 310,
      proteinG: 5,
      fatG: 0.5,
      carbsG: 71.3,
    });
  });

  it("returns the stored entry when a retry sends it again", async () => {
    const stored = { ...riceLog(240), id: "stored" };
    mocked(foodLogRepo.insertOne).mockResolvedValue(null);
    mocked(foodLogRepo.findByClientId).mockResolvedValue(stored);

    expect(await createFoodLog(USER_ID, riceLog(240))).toBe(stored);
  });

  it("rejects an entry above 5,000 kcal", async () => {
    const lard = {
      ...riceLog(600),
      perHundred: { ...COOKED_RICE, kcal: 900 },
    };
    await expect(createFoodLog(USER_ID, lard)).rejects.toMatchObject({
      status: 400,
    });
    expect(foodLogRepo.insertOne).not.toHaveBeenCalled();
  });
});

describe("updateFoodLog", () => {
  it("does not carry rounding over from a tiny amount", async () => {
    // 2 g reads 3 kcal. Scaling that to 200 g would give 300.
    mocked(foodLogRepo.findByClientId).mockResolvedValue({
      ...riceLog(2),
      kcal: 3,
    });

    expect(
      await updateFoodLog(USER_ID, "id", { quantity: 200, grams: 200 }),
    ).toMatchObject({ kcal: 258 });
  });

  it("scales a quick add by its quantity", async () => {
    mocked(foodLogRepo.findByClientId).mockResolvedValue({
      ...riceLog(1),
      itemType: "quick",
      grams: null,
      quantity: 1,
      perHundred: undefined,
      perServing: { ...COOKED_RICE, kcal: 450 },
    });

    expect(await updateFoodLog(USER_ID, "id", { quantity: 2 })).toMatchObject({
      kcal: 900,
    });
  });

  it("does not let a logged food change its values", async () => {
    mocked(foodLogRepo.findByClientId).mockResolvedValue(riceLog(100));

    await expect(
      updateFoodLog(USER_ID, "id", { perServing: COOKED_RICE }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
