import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/web-push.js", () => ({
  isPushConfigured: true,
  vapidPublicKey: "test-public-key",
  sendPush: vi.fn(),
}));
vi.mock("../repositories/push-subscription.repository.js", () => ({
  findByUserId: vi.fn(),
  deleteByEndpoint: vi.fn(),
  upsertByEndpoint: vi.fn(),
}));

import { subscriptionSchema } from "../controllers/push.controller.js";
import { sendPush } from "../lib/web-push.js";
import * as repo from "../repositories/push-subscription.repository.js";
import {
  cancelRestTimerPushService,
  scheduleRestTimerPushService,
} from "../services/push.service.js";

const device = (endpoint: string) => ({
  userId: "u1",
  endpoint,
  p256dh: "k",
  auth: "a",
});

describe("rest timer push", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    (repo.findByUserId as Mock).mockResolvedValue([device("a"), device("b")]);
    (sendPush as Mock).mockResolvedValue("sent");
  });
  afterEach(() => vi.useRealTimers());

  it("pushes to every device once the rest is over, not before", async () => {
    scheduleRestTimerPushService("u1", 60, "Bench Press");

    await vi.advanceTimersByTimeAsync(60_000);
    expect(sendPush).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2_000);
    expect(sendPush).toHaveBeenCalledTimes(2);
    expect((sendPush as Mock).mock.calls[0][1]).toMatchObject({
      body: "Next set: Bench Press",
      url: "/log",
    });
  });

  it("sends nothing after a cancel, and only once after a reschedule", async () => {
    scheduleRestTimerPushService("u1", 30);
    cancelRestTimerPushService("u1");
    await vi.advanceTimersByTimeAsync(40_000);
    expect(sendPush).not.toHaveBeenCalled();

    scheduleRestTimerPushService("u1", 30);
    scheduleRestTimerPushService("u1", 90);
    await vi.advanceTimersByTimeAsync(100_000);
    expect(sendPush).toHaveBeenCalledTimes(2);
  });

  it("forgets devices the push service reports as gone, and survives one failing", async () => {
    (sendPush as Mock)
      .mockResolvedValueOnce("gone")
      .mockRejectedValueOnce(new Error("push service down"));

    scheduleRestTimerPushService("u1", 1);
    await vi.advanceTimersByTimeAsync(5_000);

    expect(repo.deleteByEndpoint).toHaveBeenCalledTimes(1);
    expect(repo.deleteByEndpoint).toHaveBeenCalledWith("a");
  });
});

describe("push subscription validation", () => {
  const keys = { p256dh: "k", auth: "a" };

  it("accepts browser push services and rejects anything else", () => {
    const ok = (endpoint: string) =>
      subscriptionSchema.safeParse({ endpoint, keys }).success;

    expect(ok("https://web.push.apple.com/abc")).toBe(true);
    expect(ok("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(ok("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(
      true,
    );
    expect(ok("http://web.push.apple.com/abc")).toBe(false);
    expect(ok("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(ok("https://push.apple.com.evil.example/abc")).toBe(false);
  });
});
