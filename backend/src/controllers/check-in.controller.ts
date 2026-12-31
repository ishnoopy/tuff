import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import * as checkInService from "../services/check-in.service.js";
import { parse, todaySchema } from "../utils/nutrition/schemas.js";

const querySchema = z.object({ localDate: todaySchema });

const saveSchema = z.object({
  localDate: todaySchema,
  useNewTargets: z.boolean(),
});

export async function getCheckIn(c: Context) {
  const { localDate } = parse(querySchema, c.req.query());
  const data = await checkInService.getCheckIn(c.get("user").id, localDate);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function saveCheckIn(c: Context) {
  const { localDate, useNewTargets } = parse(saveSchema, await c.req.json());
  const data = await checkInService.saveCheckIn(
    c.get("user").id,
    localDate,
    useNewTargets,
  );
  return c.json({ success: true, data }, StatusCodes.OK);
}
