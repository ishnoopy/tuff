import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as profileRepo from "../repositories/nutrition-profile.repository.js";
import * as targetRepo from "../repositories/nutrition-target.repository.js";
import * as userRepo from "../repositories/user.repository.js";
import * as weightRepo from "../repositories/weight-entry.repository.js";
import {
  getSetup,
  saveSetup,
  type SetupInput,
} from "../services/nutrition-profile.service.js";
import { saveWeighIn } from "../services/weight.service.js";

vi.mock("../repositories/nutrition-profile.repository.js", () => ({
  findOne: vi.fn(),
  upsertOne: vi.fn(),
}));
vi.mock("../repositories/nutrition-target.repository.js", () => ({
  findAll: vi.fn(),
  upsertOne: vi.fn(),
}));
vi.mock("../repositories/user.repository.js", () => ({
  findOne: vi.fn(),
  updateUser: vi.fn(),
}));
vi.mock("../repositories/weight-entry.repository.js", () => ({
  findAll: vi.fn(),
  upsertOne: vi.fn(),
}));

const USER_ID = "6936810d0589536bab9e11b6";
const mocked = (fn: unknown) => fn as Mock;

const cut: SetupInput = {
  localDate: "2026-12-31",
  goalMode: "cut",
  ratePctPerWeek: -0.5,
  weightKg: 80,
  heightCm: 175,
  age: 30,
  sexForFormula: "male",
  activityFactor: 1.55,
  bodyFatPct: null,
  manualTarget: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocked(profileRepo.findOne).mockResolvedValue(null);
  mocked(targetRepo.findAll).mockResolvedValue([]);
  mocked(weightRepo.findAll).mockResolvedValue([]);
  mocked(userRepo.findOne).mockResolvedValue({
    id: USER_ID,
    fitnessGoal: "fat_loss",
    gender: "prefer_not_to_say",
    weight: 81,
  });
});

describe("nutrition setup", () => {
  it("suggests answers from the profile and writes nothing", async () => {
    const setup = await getSetup(USER_ID);
    expect(setup).toMatchObject({
      isSetUp: false,
      prefill: {
        goalMode: "cut",
        ratePctPerWeek: -0.5,
        sexForFormula: null,
        activityFactor: 1.375,
        weightKg: 81,
      },
    });
    expect(profileRepo.upsertOne).not.toHaveBeenCalled();
  });

  it("stores the worked-out target and never the coach's fields", async () => {
    await saveSetup(USER_ID, cut);
    expect(targetRepo.upsertOne).toHaveBeenCalledWith(
      expect.objectContaining({
        effectiveFrom: "2026-12-31",
        kcal: 2270,
        proteinG: 175,
        basis: "equation",
        weightKgUsed: 80,
      }),
    );
    expect(userRepo.updateUser).toHaveBeenCalledWith(USER_ID, {
      height: 175,
      age: 30,
    });
  });

  it.each<[string, Partial<SetupInput>]>([
    ["a pace outside the goal's range", { ratePctPerWeek: -1.5 }],
    ["a cut under 18", { age: 17 }],
    ["a cut at a low BMI", { weightKg: 55 }],
    [
      "hand-set calories under the floor",
      { manualTarget: { kcal: 1400, proteinG: 150, fatG: 60 } },
    ],
    [
      "hand-set fat under the floor",
      { manualTarget: { kcal: 2000, proteinG: 150, fatG: 30 } },
    ],
    [
      "a hand-set deficit under 18",
      {
        age: 17,
        goalMode: "recomp",
        ratePctPerWeek: 0,
        manualTarget: { kcal: 2000, proteinG: 150, fatG: 60 },
      },
    ],
  ])("refuses %s and stores nothing", async (_name, change) => {
    await expect(saveSetup(USER_ID, { ...cut, ...change })).rejects.toThrow();
    expect(profileRepo.upsertOne).not.toHaveBeenCalled();
    expect(targetRepo.upsertOne).not.toHaveBeenCalled();
  });
});

describe("saveWeighIn", () => {
  it("keeps the profile on the latest date when an older day is filled in", async () => {
    mocked(weightRepo.findAll).mockResolvedValue([
      { localDate: "2026-12-29", weightKg: 82 },
      { localDate: "2026-12-31", weightKg: 80 },
    ]);
    await saveWeighIn({
      userId: USER_ID,
      localDate: "2026-12-29",
      weightKg: 82,
    });
    expect(userRepo.updateUser).toHaveBeenCalledWith(USER_ID, { weight: 80 });
  });
});
