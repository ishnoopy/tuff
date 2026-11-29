import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as planRepo from "../repositories/plan.repository.js";
import { reorderPlansService } from "../services/plan.service.js";

vi.mock("../repositories/plan.repository.js", () => ({
  findAll: vi.fn(),
  updateOrder: vi.fn(),
}));

const USER_ID = "6936810d0589536bab9e11b6";
const PLAN_A = "aaaaaaaaaaaaaaaaaaaaaaaa";
const PLAN_B = "bbbbbbbbbbbbbbbbbbbbbbbb";
const SOMEONE_ELSES_PLAN = "cccccccccccccccccccccccc";

describe("reorderPlansService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (planRepo.findAll as unknown as Mock).mockResolvedValue([
      { id: PLAN_A, userId: USER_ID, title: "A", workouts: [] },
      { id: PLAN_B, userId: USER_ID, title: "B", workouts: [] },
    ]);
  });

  it("saves the new order when every owned plan is listed once", async () => {
    await reorderPlansService([PLAN_B, PLAN_A], USER_ID);

    expect(planRepo.updateOrder).toHaveBeenCalledWith([PLAN_B, PLAN_A]);
  });

  it.each([
    ["a plan the user does not own", [PLAN_A, SOMEONE_ELSES_PLAN]],
    ["a missing plan", [PLAN_A]],
    ["a duplicated plan", [PLAN_A, PLAN_A]],
  ])("rejects %s without writing", async (_label, planIds) => {
    // CustomError resets its prototype, so subclasses can't be matched with instanceof.
    await expect(
      reorderPlansService(planIds, USER_ID),
    ).rejects.toMatchObject({ status: 400 });
    expect(planRepo.updateOrder).not.toHaveBeenCalled();
  });
});
