import type { FoodSource, IFood } from "../models/food.model.js";
import * as foodRepository from "../repositories/food.repository.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";

/**
 * One food as a plain list, because repeating the field names 1,500 times doubles the download:
 * id, source, name, aliases, kcal, protein, carbs, fat, fiber, edible %, servings as [label, grams].
 * `decodeFoodRow` in the frontend's `lib/food/foodTable.ts` reads it; change both together.
 */
export type FoodRow = [
  id: string,
  source: FoodSource,
  name: string,
  aliases: string[],
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  fiberG: number | null,
  ediblePct: number,
  servings: [label: string, grams: number][],
];

export interface FoodTable {
  version: string;
  /** Null when the device already holds this version. */
  foods: FoodRow[] | null;
}

// Returns the shared food table the device searches, or just the version when its copy is current.
// Does NOT: include the user's own foods.
export async function getFoodTable(knownVersion?: string): Promise<FoodTable> {
  const { count, updatedAt } = await foodRepository.findSharedState();
  const version = `${count}-${updatedAt?.getTime() ?? 0}`;

  if (knownVersion === version) {
    return { version, foods: null };
  }

  const foods = await foodRepository.findShared();
  return {
    version,
    foods: foods.map((food) => [
      food.id as string,
      food.source,
      food.name,
      food.aliases,
      food.perHundred.kcal,
      food.perHundred.proteinG,
      food.perHundred.carbsG,
      food.perHundred.fatG,
      food.perHundred.fiberG,
      food.ediblePct,
      food.servings.map(({ label, grams }) => [label, grams]),
    ]),
  };
}

export type OwnFoodValues = Pick<
  IFood,
  "name" | "brand" | "perHundred" | "servings" | "isEstimate"
>;

// Lists the foods the user typed in, newest change first.
export async function listOwnFoods(userId: string): Promise<IFood[]> {
  return await foodRepository.findOwn(userId);
}

// Saves a food under the id the device made, once, however many times it is sent.
export async function createOwnFood(
  userId: string,
  food: OwnFoodValues & { id: string },
): Promise<IFood> {
  const inserted = await foodRepository.insertOwn(userId, food);
  if (inserted) return inserted;

  const stored = await foodRepository.findOwnById(userId, food.id);
  if (!stored) {
    throw new BadRequestError("That id is taken");
  }
  return stored;
}

// Replaces the values of one of the user's foods.
// Does NOT: change entries already logged; each keeps the values it was logged with.
export async function updateOwnFood(
  userId: string,
  id: string,
  values: OwnFoodValues,
): Promise<IFood> {
  const updated = await foodRepository.updateOwn(userId, id, values);
  if (!updated) {
    throw new NotFoundError("Food not found");
  }
  return updated;
}

// Takes a food out of search. Safe to repeat.
// Does NOT: delete it; recipes and past entries may still point at it.
export async function archiveOwnFood(userId: string, id: string) {
  await foodRepository.archiveOwn(userId, id);
}
