import { ApiError, NetworkError } from "@/lib/api";
import { canStillSucceed, saveRetryDelay } from "@/lib/saveRetry";
import { describe, expect, it } from "vitest";

describe("canStillSucceed", () => {
  it.each([
    ["no signal", new TypeError("Failed to fetch")],
    ["a session renewal that was cut off", new NetworkError("offline")],
    ["a deploy in progress", new ApiError("Bad gateway", 502)],
    ["a rate limit", new ApiError("Too many requests", 429)],
  ])("keeps the save on %s", (_name, error) => {
    expect(canStillSucceed(error)).toBe(true);
  });

  it.each([400, 401, 403, 404])("gives up on %i", (status) => {
    expect(canStillSucceed(new ApiError("No", status))).toBe(false);
  });
});

describe("saveRetryDelay", () => {
  it("waits as long as the server asked", () => {
    expect(saveRetryDelay(0, new ApiError("Slow down", 429, 45))).toBe(45_000);
  });

  it("backs off and stops growing at 30 seconds", () => {
    const error = new TypeError("Failed to fetch");
    expect(saveRetryDelay(0, error)).toBe(1000);
    expect(saveRetryDelay(20, error)).toBe(30_000);
  });
});
