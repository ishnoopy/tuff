import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as exerciseRepo from "../repositories/exercise.repository.js";
import { getAllExercisesService } from "../services/exercise.service.js";

vi.mock("../repositories/exercise.repository.js", () => ({
  findByQuery: vi.fn().mockResolvedValue([]),
  countByQuery: vi.fn().mockResolvedValue(0),
}));

describe("getAllExercisesService query", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hides archived exercises and scopes to the user's own plus built-ins", async () => {
    await getAllExercisesService("user-1");

    expect((exerciseRepo.findByQuery as Mock).mock.calls[0][0]).toEqual({
      $or: [{ userId: "user-1" }, { userId: { $exists: false } }],
      archivedAt: null,
    });
  });

  it("filters by muscle and searches the name literally", async () => {
    await getAllExercisesService("user-1", {
      search: " 3/4 sit-up (wide) ",
      muscle: "core",
    });

    const query = (exerciseRepo.findByQuery as Mock).mock.calls[0][0];
    expect(query.$and[0]).toMatchObject({
      archivedAt: null,
      primaryMuscles: "core",
    });
    expect(query.$and[1]).toEqual({
      name: { $regex: "3/4 sit-up \\(wide\\)", $options: "i" },
    });
  });
});
