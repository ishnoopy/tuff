interface FoodAccess {
  isPioneer?: boolean;
  nutritionEnabled?: boolean;
}

/** Who sees Food: every pioneer, and accounts switched on by hand. The server checks the same rule. */
export const canUseFood = (user: FoodAccess | null | undefined): boolean =>
  Boolean(user?.isPioneer || user?.nutritionEnabled);
