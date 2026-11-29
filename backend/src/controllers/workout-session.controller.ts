import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import * as workoutSessionService from "../services/workout-session.service.js";
import { BadRequestError } from "../utils/errors.js";

const saveWorkoutSessionSchema = z.object({
  planId: z.string().length(24, "Invalid plan ID"),
  workoutId: z.string().length(24, "Invalid workout ID"),
  startedAt: z.coerce.date(),
  finishedAt: z.coerce.date(),
});

export async function saveWorkoutSession(c: Context) {
  const body = await c.req.json();
  const validation = await saveWorkoutSessionSchema.safeParseAsync(body);

  if (!validation.success) {
    throw new BadRequestError(validation.error);
  }

  const userId = c.get("user").id;
  const session = await workoutSessionService.saveWorkoutSessionService(
    validation.data,
    userId,
  );

  return c.json(
    {
      success: true,
      data: session,
    },
    StatusCodes.OK,
  );
}

export async function getWorkoutSessions(c: Context) {
  const userId = c.get("user").id;
  const sessions =
    await workoutSessionService.listWorkoutSessionsService(userId);

  return c.json(
    {
      success: true,
      data: sessions,
    },
    StatusCodes.OK,
  );
}
