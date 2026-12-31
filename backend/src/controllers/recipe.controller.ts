import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { YIELD_KINDS } from "../models/recipe.model.js";
import * as recipeService from "../services/recipe.service.js";
import {
  objectIdSchema,
  parse,
  perHundredSchema,
} from "../utils/nutrition/schemas.js";

/** A pot, not a plate: a batch may weigh far more than one entry may. */
const MAX_BATCH_GRAMS = 50_000;

const gramsSchema = z.number().positive().max(MAX_BATCH_GRAMS);

const recipeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  ingredients: z
    .array(
      z.object({
        foodId: objectIdSchema,
        name: z.string().trim().min(1).max(200),
        grams: gramsSchema,
        ediblePct: z.number().positive().max(100).default(100),
        perHundred: perHundredSchema,
        isEstimate: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(50),
  waterAddedG: z.number().min(0).max(MAX_BATCH_GRAMS).default(0),
  yieldKind: z.enum(YIELD_KINDS).default("all"),
  cookedWeightG: gramsSchema.nullable().default(null),
  potWeightG: gramsSchema.nullable().default(null),
  servings: z.number().positive().max(100).nullable().default(null),
});

export async function listRecipes(c: Context) {
  const data = await recipeService.listRecipes(c.get("user").id);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function saveRecipe(c: Context) {
  const id = parse(objectIdSchema, c.req.param("id"));
  const recipe = parse(recipeSchema, await c.req.json());
  const data = await recipeService.saveRecipe(c.get("user").id, id, recipe);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function archiveRecipe(c: Context) {
  const id = parse(objectIdSchema, c.req.param("id"));
  await recipeService.archiveRecipe(c.get("user").id, id);
  return c.json({ success: true }, StatusCodes.OK);
}
