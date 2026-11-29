import { Hono } from "hono";
import {
  createPlan,
  deletePlan,
  getPlan,
  getPlans,
  reorderPlans,
  updatePlan,
} from "../controllers/plan.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { generalRateLimiter } from "../middlewares/rate-limiter.middleware.js";

const router = new Hono()
  .get("/plans", authMiddleware, generalRateLimiter, getPlans)
  .get("/plans/:id", authMiddleware, generalRateLimiter, getPlan)
  .post("/plans", authMiddleware, generalRateLimiter, createPlan)
  // Registered before /plans/:id so "order" is not read as a plan id.
  .patch("/plans/order", authMiddleware, generalRateLimiter, reorderPlans)
  .patch("/plans/:id", authMiddleware, generalRateLimiter, updatePlan)
  .delete("/plans/:id", authMiddleware, generalRateLimiter, deletePlan);

export default router;
