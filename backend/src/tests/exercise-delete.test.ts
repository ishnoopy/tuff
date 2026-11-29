import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as exerciseRepo from "../repositories/exercise.repository.js";
import { deleteExerciseService } from "../services/exercise.service.js";

vi.mock("../repositories/exercise.repository.js", () => ({
  findById: vi.fn(),
  updateExercise: vi.fn(),
}));

const USER_ID = "6936810d0589536bab9e11b6";
const EXERCISE_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";

describe("deleteExerciseService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("archives the exercise instead of deleting it, so old logs keep its name", async () => {
    (exerciseRepo.findById as unknown as Mock).mockResolvedValue({
      id: EXERCISE_ID,
      userId: USER_ID,
    });

    await deleteExerciseService(EXERCISE_ID, USER_ID);

    expect(exerciseRepo.updateExercise).toHaveBeenCalledWith(EXERCISE_ID, {
      archivedAt: expect.any(Date),
    });
  });

  it("refuses to remove a built-in exercise", async () => {
    (exerciseRepo.findById as unknown as Mock).mockResolvedValue({
      id: EXERCISE_ID,
    });

    await expect(
      deleteExerciseService(EXERCISE_ID, USER_ID),
    ).rejects.toMatchObject({ status: 400 });
    expect(exerciseRepo.updateExercise).not.toHaveBeenCalled();
  });
});
