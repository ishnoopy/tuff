import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import * as exerciseService from "../services/exercise.service.js";
import { BadRequestError } from "../utils/errors.js";

export const createExerciseSchema = z.object({
  workoutId: z.string().min(24).max(24).optional(),
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  notes: z.string().optional(),
  restTime: z.number().int().positive(),
  images: z.array(z.string()).default([]),
  active: z.boolean().default(true),
  mechanic: z.string().min(1, "Mechanic is required"),
  equipment: z.string().min(1, "Equipment is required"),
  primaryMuscles: z.array(z.string()).default([]),
  secondaryMuscles: z.array(z.string()).default([]),
});

const updateExerciseSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  notes: z.string().optional(),
  restTime: z.number().int().positive().optional(),
  active: z.boolean().optional(),
  mechanic: z.string().min(1, "Mechanic is required").optional(),
  equipment: z.string().min(1, "Equipment is required").optional(),
  primaryMuscles: z.array(z.string()).default([]).optional(),
  secondaryMuscles: z.array(z.string()).default([]).optional(),
});

const idParamSchema = z.object({
  id: z.string().min(24).max(24),
});

const getExercisesQuerySchema = z.object({
  page: z
    .string()
    .transform((val) => {
      const num = parseInt(val, 10);
      return isNaN(num) || num < 1 ? 1 : num;
    })
    .optional(),
  limit: z
    .string()
    .transform((val) => {
      const num = parseInt(val, 10);
      return isNaN(num) || num < 1 ? 20 : Math.min(num, 100);
    })
    .optional(),
  search: z.string().optional(),
  muscle: z.string().trim().toLowerCase().min(1).max(40).optional(),
});

export async function getExercises(c: Context) {
  const params = await getExercisesQuerySchema.safeParseAsync(c.req.query());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const search = params.data.search?.trim();
  const userId = c.get("user").id;

  const result = await exerciseService.getAllExercisesService(userId, {
    page: params.data.page,
    limit: params.data.limit,
    search,
    muscle: params.data.muscle,
  });

  return c.json(
    {
      success: true,
      data: result.data,
      pagination: result.pagination,
    },
    StatusCodes.OK,
  );
}

export async function getExercise(c: Context) {
  const params = await idParamSchema.safeParseAsync(c.req.param());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const userId = c.get("user").id;
  const exercise = await exerciseService.getExerciseByIdService(
    params.data.id,
    userId,
  );

  return c.json(
    {
      success: true,
      data: exercise,
    },
    StatusCodes.OK,
  );
}

export async function createExercise(c: Context) {
  const body = await c.req.json();
  const validation = await createExerciseSchema.safeParseAsync(body);

  if (!validation.success) {
    throw new BadRequestError(validation.error);
  }

  const userId = c.get("user").id;
  const exercise = await exerciseService.createExerciseService(
    validation.data,
    userId,
  );

  return c.json(
    {
      success: true,
      data: exercise,
    },
    StatusCodes.CREATED,
  );
}

export async function updateExercise(c: Context) {
  const params = await idParamSchema.safeParseAsync(c.req.param());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const body = await c.req.json();
  const validation = await updateExerciseSchema.safeParseAsync(body);

  if (!validation.success) {
    throw new BadRequestError(validation.error);
  }

  const userId = c.get("user").id;
  const exercise = await exerciseService.updateExerciseService(
    params.data.id,
    validation.data,
    userId,
  );

  return c.json(
    {
      success: true,
      data: exercise,
    },
    StatusCodes.OK,
  );
}

export async function deleteExercise(c: Context) {
  const params = await idParamSchema.safeParseAsync(c.req.param());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const userId = c.get("user").id;
  await exerciseService.deleteExerciseService(params.data.id, userId);

  return c.json(
    {
      success: true,
      message: "Exercise deleted successfully",
    },
    StatusCodes.OK,
  );
}
