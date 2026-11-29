import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as workoutRepo from "../repositories/workout.repository.js";
import * as sessionRepo from "../repositories/workout-session.repository.js";
import { saveWorkoutSessionService } from "../services/workout-session.service.js";

vi.mock("../repositories/workout.repository.js", () => ({
  findById: vi.fn(),
}));
vi.mock("../repositories/workout-session.repository.js", () => ({
  upsertOne: vi.fn(),
}));

const USER_ID = "6936810d0589536bab9e11b6";
const session = (startedAt: string, finishedAt: string) => ({
  planId: "aaaaaaaaaaaaaaaaaaaaaaaa",
  workoutId: "bbbbbbbbbbbbbbbbbbbbbbbb",
  startedAt: new Date(startedAt),
  finishedAt: new Date(finishedAt),
});

describe("saveWorkoutSessionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (workoutRepo.findById as unknown as Mock).mockResolvedValue({
      userId: USER_ID,
    });
  });

  it("saves a session on the user's own workout", async () => {
    const payload = session("2026-11-28T10:00:00Z", "2026-11-28T10:52:00Z");

    await saveWorkoutSessionService(payload, USER_ID);

    expect(sessionRepo.upsertOne).toHaveBeenCalledWith({
      ...payload,
      userId: USER_ID,
    });
  });

  it.each([
    ["finishes before it starts", "2026-11-28T10:00:00Z", "2026-11-28T09:00:00Z"],
    ["runs longer than a day", "2026-11-28T10:00:00Z", "2026-11-30T10:00:00Z"],
  ])("rejects a session that %s", async (_label, startedAt, finishedAt) => {
    await expect(
      saveWorkoutSessionService(session(startedAt, finishedAt), USER_ID),
    ).rejects.toMatchObject({ status: 400 });
    expect(sessionRepo.upsertOne).not.toHaveBeenCalled();
  });

  it("rejects a session on someone else's workout", async () => {
    (workoutRepo.findById as unknown as Mock).mockResolvedValue({
      userId: "cccccccccccccccccccccccc",
    });

    await expect(
      saveWorkoutSessionService(
        session("2026-11-28T10:00:00Z", "2026-11-28T10:52:00Z"),
        USER_ID,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(sessionRepo.upsertOne).not.toHaveBeenCalled();
  });
});
