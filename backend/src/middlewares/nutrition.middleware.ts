import type { Context, Next } from "hono";
import { assertNutritionEnabled } from "../services/nutrition-access.service.js";

/** Lets a request through only when the account has nutrition switched on. Runs after `authMiddleware`. */
export async function nutritionGuard(c: Context, next: Next) {
  await assertNutritionEnabled(c.get("user").id);
  return next();
}
