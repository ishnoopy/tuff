import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as buddyRepo from "../repositories/buddy.repository.js";
import * as nudgeRepo from "../repositories/buddy-nudge.repository.js";
import * as settingRepo from "../repositories/setting.repository.js";
import * as userRepo from "../repositories/user.repository.js";
import { listBuddies } from "../services/buddy.service.js";

vi.mock("../repositories/buddy.repository.js", () => ({
  findActiveBuddiesByUserId: vi.fn(),
}));
vi.mock("../repositories/buddy-nudge.repository.js", () => ({
  findNudgeDatesByBuddyAndUser: vi.fn(),
}));
vi.mock("../repositories/setting.repository.js", () => ({
  findByUserId: vi.fn(),
}));
vi.mock("../repositories/user.repository.js", () => ({
  findByIds: vi.fn(),
}));

const ME = "6936810d0589536bab9e11b6";
const PARTNER = "aaaaaaaaaaaaaaaaaaaaaaaa";
const day = (date: string) => new Date(`${date}T00:00:00.000Z`);

/** Both lifters bumped on each given day, and the stored streak is a stale 1 from the last bump. */
const streakOn = async (today: string, restDays: number, shared: string[]) => {
  vi.setSystemTime(new Date(`${today}T09:00:00.000Z`));
  (settingRepo.findByUserId as Mock).mockResolvedValue({
    settings: { restDays },
  });
  (nudgeRepo.findNudgeDatesByBuddyAndUser as Mock).mockResolvedValue(
    shared.map(day),
  );
  const [buddy] = await listBuddies(ME);
  return buddy.streak;
};

describe("buddy streak on read", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    (buddyRepo.findActiveBuddiesByUserId as Mock).mockResolvedValue([
      {
        id: "bbbbbbbbbbbbbbbbbbbbbbbb",
        userAId: PARTNER,
        userBId: ME,
        streak: { currentCount: 1, longestCount: 1, lastActiveDate: null },
      },
    ]);
    (userRepo.findByIds as Mock).mockResolvedValue([
      { id: PARTNER, username: "kai" },
    ]);
  });
  afterEach(() => vi.useRealTimers());

  it("holds through rest days without anyone opening the app", async () => {
    // Bumped Mon and Tue, then two rest days with a buffer of two.
    const streak = await streakOn("2026-11-26", 2, ["2026-11-23", "2026-11-24"]);

    expect(streak).toMatchObject({
      currentCount: 3,
      sharedToday: false,
      restDaysLeft: 0,
      expiringCount: 0,
    });
  });

  it("flags the streak as saveable the day after the rest days run out", async () => {
    const streak = await streakOn("2026-11-27", 2, ["2026-11-23", "2026-11-24"]);

    expect(streak).toMatchObject({
      currentCount: 0,
      restDaysLeft: null,
      expiringCount: 4,
    });
  });

  it("ends the streak once that day passes too, instead of showing the stale stored count", async () => {
    const streak = await streakOn("2026-11-28", 2, ["2026-11-23", "2026-11-24"]);

    expect(streak).toMatchObject({ currentCount: 0, expiringCount: 0 });
  });
});
