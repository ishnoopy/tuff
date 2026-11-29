import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as buddyRepo from "../repositories/buddy.repository.js";
import * as logRepo from "../repositories/log.repository.js";
import * as sessionRepo from "../repositories/workout-session.repository.js";
import { getBuddyActivity } from "../services/buddy.service.js";

vi.mock("../repositories/buddy.repository.js", () => ({
  findActiveBuddiesByUserId: vi.fn(),
}));
vi.mock("../repositories/log.repository.js", () => ({
  findLatestSessionLogs: vi.fn(),
}));
vi.mock("../repositories/workout-session.repository.js", () => ({
  findLatestSince: vi.fn(),
}));

const ME = "6936810d0589536bab9e11b6";
const PARTNER = "aaaaaaaaaaaaaaaaaaaaaaaa";
const set = { setNumber: 1, reps: 8, weight: 60 };

describe("getBuddyActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (buddyRepo.findActiveBuddiesByUserId as unknown as Mock).mockResolvedValue([
      { id: "buddy1", userAId: PARTNER, userBId: ME },
    ]);
  });

  // Dates are ISO strings here because that is what the repositories return after their camelCase pass.
  it("summarises the partner's latest session without exposing sets", async () => {
    const workout = { id: "bbbbbbbbbbbbbbbbbbbbbbbb", title: "Push Day" };
    (logRepo.findLatestSessionLogs as unknown as Mock).mockResolvedValue([
      {
        workoutId: workout,
        sets: [set, set],
        createdAt: "2026-11-28T10:10:00.000Z",
      },
      {
        workoutId: workout,
        sets: [set],
        createdAt: "2026-11-28T10:40:00.000Z",
      },
    ]);
    (sessionRepo.findLatestSince as unknown as Mock).mockResolvedValue({
      startedAt: "2026-11-28T10:00:00.000Z",
      finishedAt: "2026-11-28T10:52:00.000Z",
    });

    const activity = await getBuddyActivity(ME);

    expect(logRepo.findLatestSessionLogs).toHaveBeenCalledWith(PARTNER);
    expect(sessionRepo.findLatestSince).toHaveBeenCalledWith(
      PARTNER,
      workout.id,
      new Date("2026-11-27T22:10:00.000Z"),
    );
    expect(activity).toEqual([
      {
        partnerId: PARTNER,
        lastSession: {
          workoutTitle: "Push Day",
          lastLoggedAt: "2026-11-28T10:40:00.000Z",
          exerciseCount: 2,
          totalSets: 3,
          durationMinutes: 52,
        },
      },
    ]);
  });

  it("returns no session for a partner who has never logged", async () => {
    (logRepo.findLatestSessionLogs as unknown as Mock).mockResolvedValue([]);

    expect(await getBuddyActivity(ME)).toEqual([
      { partnerId: PARTNER, lastSession: null },
    ]);
  });
});
