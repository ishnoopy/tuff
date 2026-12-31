import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCheckIn, saveCheckIn } from "../controllers/check-in.controller.js";
import {
  archiveOwnFood,
  createOwnFood,
  getFoodTable,
  listOwnFoods,
  updateOwnFood,
} from "../controllers/food.controller.js";
import {
  answerDay,
  createFoodLog,
  deleteFoodLog,
  listFoodLogs,
  updateFoodLog,
} from "../controllers/food-log.controller.js";
import {
  draftFromPhoto,
  draftFromText,
  getQuota,
  readLabel,
} from "../controllers/nutrition-ai.controller.js";
import {
  getSetup,
  getWeights,
  saveSetup,
  saveWeighIn,
} from "../controllers/nutrition-profile.controller.js";
import {
  archiveRecipe,
  listRecipes,
  saveRecipe,
} from "../controllers/recipe.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { nutritionGuard } from "../middlewares/nutrition.middleware.js";
import { generalRateLimiter } from "../middlewares/rate-limiter.middleware.js";

// A little over the largest photo allowed, for the rest of the form.
const photoLimit = bodyLimit({ maxSize: 2 * 1024 * 1024 });

// Guarded once for the whole prefix, so a new route cannot forget it.
const router = new Hono()
  .use("/nutrition/*", authMiddleware, generalRateLimiter, nutritionGuard)
  .get("/nutrition/foods/table", getFoodTable)
  .get("/nutrition/foods/mine", listOwnFoods)
  .post("/nutrition/foods", createOwnFood)
  .patch("/nutrition/foods/:id", updateOwnFood)
  .delete("/nutrition/foods/:id", archiveOwnFood)
  .get("/nutrition/recipes", listRecipes)
  .put("/nutrition/recipes/:id", saveRecipe)
  .delete("/nutrition/recipes/:id", archiveRecipe)
  .get("/nutrition/logs", listFoodLogs)
  .post("/nutrition/logs", createFoodLog)
  .patch("/nutrition/logs/:clientId", updateFoodLog)
  .delete("/nutrition/logs/:clientId", deleteFoodLog)
  .put("/nutrition/days/:date", answerDay)
  .get("/nutrition/weights", getWeights)
  .put("/nutrition/weights/:date", saveWeighIn)
  .get("/nutrition/profile", getSetup)
  .put("/nutrition/profile", saveSetup)
  .get("/nutrition/check-in", getCheckIn)
  .post("/nutrition/check-in", saveCheckIn)
  .get("/nutrition/ai/quota", getQuota)
  .post("/nutrition/ai/text", draftFromText)
  .post("/nutrition/ai/meal-photo", photoLimit, draftFromPhoto)
  .post("/nutrition/ai/label", photoLimit, readLabel);

export default router;
