import { beforeEach, describe, expect, it, vi } from "vitest";
import * as nutritionAi from "../lib/nutrition-ai.js";
import * as usageRepository from "../repositories/nutrition-ai-usage.repository.js";
import * as userRepository from "../repositories/user.repository.js";
import {
  draftFromText,
  getQuota,
  readLabel,
} from "../services/nutrition-ai.service.js";

vi.mock("../repositories/nutrition-ai-usage.repository.js");
vi.mock("../repositories/user.repository.js");
vi.mock("../lib/nutrition-ai.js", async (importOriginal) => ({
  ...(await importOriginal<typeof nutritionAi>()),
  isAiConfigured: vi.fn(() => true),
  completeJson: vi.fn(),
}));

const TODAY = "2026-12-31";
const completeJson = vi.mocked(nutritionAi.completeJson);
const addToCount = vi.mocked(usageRepository.addToCount);

const rice = {
  name: " Rice ",
  searchNames: ["rice cooked", "rice"],
  grams: 160.4,
  quantity: 1,
  unit: "cup",
  confidence: "high" as const,
  perHundred: { kcal: 129, proteinG: 2.1, carbsG: 29.7, fatG: 0.2 },
};

describe("nutrition AI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(nutritionAi.isAiConfigured).mockReturnValue(true);
    addToCount.mockResolvedValue(1);
    vi.mocked(userRepository.findOne).mockResolvedValue(null);
  });

  it("drops items and values that cannot be true", async () => {
    completeJson.mockResolvedValue({
      items: [
        rice,
        { ...rice, name: "Oil", perHundred: { ...rice.perHundred, kcal: 3700 } },
        { ...rice, name: "Air", grams: 0 },
        { ...rice, name: "Feast", grams: 90_000 },
      ],
    });
    const items = await draftFromText("user", TODAY, "1 cup rice");
    expect(items.map(({ name, grams }) => [name, grams])).toEqual([
      ["Rice", 160],
      ["Oil", 160],
    ]);
    expect(items[1].perHundred).toBeNull();
  });

  it("refuses at the cap without calling the model, and gives the count back", async () => {
    addToCount.mockResolvedValueOnce(31);
    await expect(draftFromText("user", TODAY, "rice")).rejects.toMatchObject({
      status: 403,
    });
    expect(completeJson).not.toHaveBeenCalled();
    expect(addToCount).toHaveBeenLastCalledWith("user", TODAY, -1);
  });

  it("lets an account without a cap past it, and never reports it as used up", async () => {
    vi.mocked(userRepository.findOne).mockResolvedValue({
      nutritionAiUnlimited: true,
    } as Awaited<ReturnType<typeof userRepository.findOne>>);
    addToCount.mockResolvedValueOnce(31);
    completeJson.mockResolvedValue({ items: [rice] });
    expect(await draftFromText("user", TODAY, "rice")).toHaveLength(1);

    vi.mocked(usageRepository.findCount).mockResolvedValue(31);
    const { dailyCap, remaining } = await getQuota("user", TODAY);
    expect(remaining).toBe(dailyCap);
  });

  it("does not count a failed call", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    completeJson.mockRejectedValue(new nutritionAi.NutritionAiError("timeout"));
    await expect(draftFromText("user", TODAY, "rice")).rejects.toMatchObject({
      status: 502,
    });
    expect(addToCount.mock.calls.map(([, , amount]) => amount)).toEqual([1, -1]);
  });

  it("answers 503 and counts nothing without a key", async () => {
    vi.mocked(nutritionAi.isAiConfigured).mockReturnValue(false);
    await expect(draftFromText("user", TODAY, "rice")).rejects.toMatchObject({
      status: 503,
    });
    expect(addToCount).not.toHaveBeenCalled();
    expect(await getQuota("user", TODAY)).toMatchObject({ isAvailable: false });
  });

  it("converts a label that prints only kilojoules, and rejects an unreadable one", async () => {
    const label = {
      isReadable: true,
      name: "Oats",
      brand: null,
      per: "serving",
      servingLabel: null,
      servingGrams: 40,
      kcal: null,
      kilojoules: 628,
      proteinG: 5,
      carbsG: 27,
      fatG: 3,
      fiberG: null,
    };
    completeJson.mockResolvedValueOnce(label);
    expect(await readLabel("user", TODAY, "data:")).toMatchObject({ kcal: 150 });
    completeJson.mockResolvedValueOnce({ ...label, isReadable: false });
    expect(await readLabel("user", TODAY, "data:")).toBeNull();
  });
});
