import { Hono } from "hono";
import * as jose from "jose";
import type { Mock } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "../config.js";
import { errorMiddleware } from "../middlewares/error.middleware.js";
import * as userRepo from "../repositories/user.repository.js";
import nutritionRoutes from "../routes/nutrition.routes.js";
import * as foodService from "../services/food.service.js";

vi.mock("../repositories/user.repository.js", () => ({ findOne: vi.fn() }));
vi.mock("../services/food.service.js", () => ({ getFoodTable: vi.fn() }));

const app = new Hono().route("/api", nutritionRoutes);
app.onError(errorMiddleware);

async function requestTable(signedIn: boolean) {
  const token = await new jose.SignJWT({ id: "6936810d0589536bab9e11b6" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("5m")
    .sign(new TextEncoder().encode(config.JWT_SECRET));
  return app.request("/api/nutrition/foods/table", {
    headers: signedIn ? { Cookie: `access_token=${token}` } : {},
  });
}

describe("nutrition routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (foodService.getFoodTable as Mock).mockResolvedValue({
      version: "0-0",
      foods: [],
    });
  });

  it("refuses a visitor who is not signed in", async () => {
    expect((await requestTable(false)).status).toBe(401);
  });

  it("refuses an account that is neither a pioneer nor flagged", async () => {
    (userRepo.findOne as Mock).mockResolvedValue({
      isPioneer: false,
      nutritionEnabled: false,
    });

    expect((await requestTable(true)).status).toBe(403);
    expect(foodService.getFoodTable).not.toHaveBeenCalled();
  });

  it.each([{ isPioneer: true }, { nutritionEnabled: true }])(
    "lets %o through",
    async (user) => {
      (userRepo.findOne as Mock).mockResolvedValue(user);

      expect((await requestTable(true)).status).toBe(200);
    },
  );
});
