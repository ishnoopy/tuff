import { Hono } from "hono";
import {
  getWorkoutSessions,
  saveWorkoutSession,
} from "../controllers/workout-session.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { generalRateLimiter } from "../middlewares/rate-limiter.middleware.js";

const router = new Hono()
  .get(
    "/workout-sessions",
    authMiddleware,
    generalRateLimiter,
    getWorkoutSessions,
  )
  .post(
    "/workout-sessions",
    authMiddleware,
    generalRateLimiter,
    saveWorkoutSession,
  );

export default router;
