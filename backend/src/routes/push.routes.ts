import { Hono } from "hono";
import {
  cancelRestTimerPush,
  getPushPublicKey,
  savePushSubscription,
  scheduleRestTimerPush,
} from "../controllers/push.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { generalRateLimiter } from "../middlewares/rate-limiter.middleware.js";

const router = new Hono()
  .get("/push/public-key", authMiddleware, generalRateLimiter, getPushPublicKey)
  .post(
    "/push/subscriptions",
    authMiddleware,
    generalRateLimiter,
    savePushSubscription,
  )
  .post(
    "/push/rest-timer",
    authMiddleware,
    generalRateLimiter,
    scheduleRestTimerPush,
  )
  .delete(
    "/push/rest-timer",
    authMiddleware,
    generalRateLimiter,
    cancelRestTimerPush,
  );

export default router;
