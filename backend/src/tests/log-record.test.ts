import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as logRepo from "../repositories/log.repository.js";
import { createLogService } from "../services/log.service.js";

vi.mock("../repositories/log.repository.js", () => ({
  countByQuery: vi.fn(),
  createLog: vi.fn(),
  findByExercise: vi.fn(),
  findOne: vi.fn(),
}));

const USER_ID = "6936810d0589536bab9e11b6";
const sets = (...pairs: [reps: number, weight: number][]) =>
  pairs.map(([reps, weight], index) => ({ setNumber: index + 1, reps, weight }));
const logWith = (...pairs: [number, number][]) => ({
  planId: "aaaaaaaaaaaaaaaaaaaaaaaa",
  workoutId: "bbbbbbbbbbbbbbbbbbbbbbbb",
  exerciseId: "cccccccccccccccccccccccc",
  sets: sets(...pairs),
});

describe("createLogService personal records", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (logRepo.countByQuery as unknown as Mock).mockResolvedValue(5);
    (logRepo.createLog as unknown as Mock).mockResolvedValue({ id: "log1" });
  });

  const recordFor = async (
    next: [number, number][],
    previous: [number, number][][],
  ) => {
    (logRepo.findByExercise as unknown as Mock).mockResolvedValue(
      previous.map((pairs) => ({ sets: sets(...pairs) })),
    );
    return (await createLogService(logWith(...next), USER_ID)).record;
  };

  it("reports a weight record when the top set is heavier than ever", async () => {
    expect(await recordFor([[5, 72.5]], [[[8, 70]], [[8, 60]]])).toEqual({
      type: "weight",
      value: 72.5,
      previous: 70,
    });
  });

  it("reports a reps record for bodyweight lifts", async () => {
    expect(await recordFor([[12, 0]], [[[10, 0]]])).toEqual({
      type: "reps",
      value: 12,
      previous: 10,
    });
  });

  it("reports a volume record when weight holds but total work goes up", async () => {
    expect(
      await recordFor(
        [
          [8, 60],
          [8, 60],
        ],
        [[[8, 60]]],
      ),
    ).toEqual({ type: "volume", value: 960, previous: 480 });
  });

  it("returns the saved log instead of a second copy when a client id is retried", async () => {
    (logRepo.findOne as unknown as Mock).mockResolvedValue({ id: "saved" });

    const result = await createLogService(
      { ...logWith([8, 60]), clientId: "3f0c2a52-8d1e-4a6b-9f37-1c2d3e4f5a6b" },
      USER_ID,
    );

    expect(result).toEqual({ id: "saved", record: null });
    expect(logRepo.createLog).not.toHaveBeenCalled();
  });

  it("reports nothing for a first-ever log or a matched best", async () => {
    expect(await recordFor([[8, 60]], [])).toBeNull();
    expect(await recordFor([[8, 60]], [[[8, 60]]])).toBeNull();
  });
});
