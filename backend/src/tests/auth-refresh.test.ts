import { describe, expect, it } from "vitest";
import { app } from "../index.js";

describe("POST /api/auth/refresh", () => {
  it("clears both auth cookies when the refresh token is not honoured", async () => {
    const response = await app.request("/api/auth/refresh", {
      method: "POST",
      headers: { cookie: "refresh_token=not-a-real-token" },
    });

    expect(response.status).toBe(401);
    const cleared = response.headers.getSetCookie().join("\n");
    // Max-Age=0 is how a cookie is deleted; a dead refresh cookie left behind keeps the app thinking it is signed in.
    expect(cleared).toMatch(/access_token=;[^\n]*Max-Age=0/);
    expect(cleared).toMatch(/refresh_token=;[^\n]*Max-Age=0/);
  });
});
