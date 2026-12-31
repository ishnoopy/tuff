import * as userRepository from "../repositories/user.repository.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";

// Stops anyone whose account does not have nutrition switched on.
// Rules: every pioneer has it; anyone else needs `nutrition_enabled`, set by hand in the database.
// Does NOT: look at AI quotas.
export async function assertNutritionEnabled(userId: string) {
  const user = await userRepository.findOne({ id: userId });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (!user.isPioneer && !user.nutritionEnabled) {
    throw new ForbiddenError("Nutrition is not enabled for this account");
  }
}
