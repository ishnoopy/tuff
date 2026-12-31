import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import * as nutritionProfileService from "../services/nutrition-profile.service.js";
import * as weightService from "../services/weight.service.js";
import { localDateSchema, parse } from "../utils/nutrition/schemas.js";
import {
  ACTIVITY_FACTORS,
  FORMULA_SEXES,
  GOAL_MODES,
} from "../utils/nutrition/targets.js";

const weightSchema = z.number().min(20).max(500);

const setupSchema = z.object({
  localDate: localDateSchema,
  goalMode: z.enum(GOAL_MODES),
  ratePctPerWeek: z.number(),
  weightKg: weightSchema,
  heightCm: z.number().min(50).max(300),
  age: z.number().int().min(13).max(120),
  sexForFormula: z.enum(FORMULA_SEXES),
  activityFactor: z
    .number()
    .refine(
      (factor) => ACTIVITY_FACTORS.some((allowed) => allowed === factor),
      "Must be one of the listed activity levels",
    ),
  bodyFatPct: z.number().min(4).max(60).nullable().default(null),
  manualTarget: z
    .object({
      kcal: z.number().int().max(6000),
      proteinG: z.number().min(0).max(500),
      fatG: z.number().max(400),
    })
    .nullable()
    .default(null),
});

const weighInSchema = z.object({ weightKg: weightSchema });

export async function getSetup(c: Context) {
  const data = await nutritionProfileService.getSetup(c.get("user").id);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function saveSetup(c: Context) {
  const input = parse(setupSchema, await c.req.json());
  const data = await nutritionProfileService.saveSetup(c.get("user").id, input);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function getWeights(c: Context) {
  const data = await weightService.getWeightHistory(c.get("user").id);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function saveWeighIn(c: Context) {
  const localDate = parse(localDateSchema, c.req.param("date"));
  const { weightKg } = parse(weighInSchema, await c.req.json());
  const data = await weightService.saveWeighIn({
    userId: c.get("user").id,
    localDate,
    weightKg,
  });
  return c.json({ success: true, data }, StatusCodes.OK);
}
