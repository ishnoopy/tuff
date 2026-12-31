import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import * as foodService from "../services/food.service.js";
import {
  MAX_ENTRY_GRAMS,
  objectIdSchema,
  parse,
  perHundredSchema,
} from "../utils/nutrition/schemas.js";

const tableQuerySchema = z.object({ v: z.string().max(60).optional() });

const ownFoodSchema = z.object({
  name: z.string().trim().min(1).max(200),
  brand: z.string().trim().max(80).optional(),
  perHundred: perHundredSchema,
  servings: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        grams: z.number().positive().max(MAX_ENTRY_GRAMS),
      }),
    )
    .max(5)
    .default([]),
  isEstimate: z.boolean().default(false),
});

const createSchema = ownFoodSchema.extend({ id: objectIdSchema });

export async function getFoodTable(c: Context) {
  const { v } = parse(tableQuerySchema, c.req.query());
  const data = await foodService.getFoodTable(v);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function listOwnFoods(c: Context) {
  const data = await foodService.listOwnFoods(c.get("user").id);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function createOwnFood(c: Context) {
  const food = parse(createSchema, await c.req.json());
  const data = await foodService.createOwnFood(c.get("user").id, food);
  return c.json({ success: true, data }, StatusCodes.CREATED);
}

export async function updateOwnFood(c: Context) {
  const id = parse(objectIdSchema, c.req.param("id"));
  const food = parse(ownFoodSchema, await c.req.json());
  const data = await foodService.updateOwnFood(c.get("user").id, id, food);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function archiveOwnFood(c: Context) {
  const id = parse(objectIdSchema, c.req.param("id"));
  await foodService.archiveOwnFood(c.get("user").id, id);
  return c.json({ success: true }, StatusCodes.OK);
}
