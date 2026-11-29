import type { IPlan } from "../models/plan.model.js";
import * as planRepository from "../repositories/plan.repository.js";
import * as workoutRepository from "../repositories/workout.repository.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";

export async function getAllPlansService(userId: string) {
  return await planRepository.findAll({ userId });
}

export async function getPlanByIdService(id: string, userId: string) {
  const plan = await planRepository.findById(id);

  if (!plan) {
    throw new NotFoundError("Plan not found");
  }

  // Verify ownership
  if ((plan.userId as string) !== userId) {
    throw new BadRequestError("Unauthorized access to plan");
  }

  // Get the workouts for the plan
  const workouts = await workoutRepository.findAll({ planId: id });

  return {
    ...plan,
    workouts: workouts,
  };
}

export async function createPlanService(
  payload: Omit<IPlan, "userId">,
  userId: string,
) {
  // Appends after the existing plans so a new plan doesn't jump the user's order.
  const existingPlans = await planRepository.findAll({ userId });
  return await planRepository.createPlan({
    ...payload,
    userId: userId,
    order: existingPlans.length,
  });
}

// Saves the order of the user's plan list.
// Rules: `planIds` must list every plan the user owns exactly once.
// Side effects: rewrites `order` on each of those plans.
// Does NOT: touch workouts or the active plan.
export async function reorderPlansService(planIds: string[], userId: string) {
  const plans = await planRepository.findAll({ userId });
  const ownedIds = new Set(plans.map((plan) => String(plan.id)));

  if (
    planIds.length !== ownedIds.size ||
    new Set(planIds).size !== planIds.length ||
    planIds.some((planId) => !ownedIds.has(planId))
  ) {
    throw new BadRequestError("Plan IDs must list each of your plans once");
  }

  await planRepository.updateOrder(planIds);
  return await planRepository.findAll({ userId });
}

export async function updatePlanService(
  id: string,
  payload: Partial<Omit<IPlan, "userId">>,
  userId: string,
) {
  const existingPlan = await planRepository.findById(id);

  if (!existingPlan) {
    throw new NotFoundError("Plan not found");
  }

  // Verify ownership
  if ((existingPlan.userId as string) !== userId) {
    throw new BadRequestError("Unauthorized access to plan");
  }

  const payloadWithUserId = { ...payload, userId: userId };

  return await planRepository.updatePlan(id, payloadWithUserId);
}

export async function deletePlanService(id: string, userId: string) {
  const existingPlan = await planRepository.findById(id);

  if (!existingPlan) {
    throw new NotFoundError("Plan not found");
  }

  // Verify ownership
  if ((existingPlan.userId as string) !== userId) {
    throw new BadRequestError("Unauthorized access to plan");
  }

  return await planRepository.deletePlan(id);
}
