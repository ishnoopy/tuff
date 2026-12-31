import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { FOOD_LOG_ITEM_TYPES, MEALS } from "../models/food-log.model.js";
import * as foodLogService from "../services/food-log.service.js";
import {
  localDateSchema,
  MAX_ENTRY_GRAMS,
  objectIdSchema,
  parse,
  perHundredSchema,
  perServingSchema,
} from "../utils/nutrition/schemas.js";

const clientIdSchema = z.string().uuid();
const nameSchema = z.string().trim().min(1).max(200);
const quantitySchema = z.number().positive().max(10_000);
const unitLabelSchema = z.string().trim().min(1).max(40);
const gramsSchema = z.number().positive().max(MAX_ENTRY_GRAMS).nullable();

const rangeQuerySchema = z.object({
  from: localDateSchema,
  to: localDateSchema,
});

const createSchema = z
  .object({
    clientId: clientIdSchema,
    localDate: localDateSchema,
    meal: z.enum(MEALS),
    itemType: z.enum(FOOD_LOG_ITEM_TYPES),
    foodId: objectIdSchema.optional(),
    recipeId: objectIdSchema.optional(),
    name: nameSchema,
    brand: z.string().trim().max(80).optional(),
    quantity: quantitySchema,
    unitLabel: unitLabelSchema,
    grams: gramsSchema.default(null),
    perHundred: perHundredSchema.optional(),
    perServing: perServingSchema.optional(),
    isEstimate: z.boolean().default(false),
    loggedAt: z.coerce.date(),
  })
  .refine((log) => Boolean(log.perHundred) !== Boolean(log.perServing), {
    message: "Send perHundred or perServing, not both",
    path: ["perHundred"],
  })
  .refine((log) => !log.perHundred || log.grams !== null, {
    message: "Required with perHundred",
    path: ["grams"],
  });

const updateSchema = z
  .object({
    localDate: localDateSchema,
    meal: z.enum(MEALS),
    quantity: quantitySchema,
    unitLabel: unitLabelSchema,
    grams: gramsSchema,
    name: nameSchema,
    perServing: perServingSchema,
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, "Nothing to change");

const answerDaySchema = z.object({ isComplete: z.boolean() });

export async function listFoodLogs(c: Context) {
  const { from, to } = parse(rangeQuerySchema, c.req.query());
  const data = await foodLogService.listFoodLogs(c.get("user").id, from, to);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function createFoodLog(c: Context) {
  const log = parse(createSchema, await c.req.json());
  const data = await foodLogService.createFoodLog(c.get("user").id, log);
  return c.json({ success: true, data }, StatusCodes.CREATED);
}

export async function updateFoodLog(c: Context) {
  const clientId = parse(clientIdSchema, c.req.param("clientId"));
  const changes = parse(updateSchema, await c.req.json());
  const data = await foodLogService.updateFoodLog(
    c.get("user").id,
    clientId,
    changes,
  );
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function deleteFoodLog(c: Context) {
  const clientId = parse(clientIdSchema, c.req.param("clientId"));
  await foodLogService.deleteFoodLog(c.get("user").id, clientId);
  return c.json({ success: true }, StatusCodes.OK);
}

export async function answerDay(c: Context) {
  const localDate = parse(localDateSchema, c.req.param("date"));
  const { isComplete } = parse(answerDaySchema, await c.req.json());
  const data = await foodLogService.answerDay(
    c.get("user").id,
    localDate,
    isComplete,
  );
  return c.json({ success: true, data }, StatusCodes.OK);
}
