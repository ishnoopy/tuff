export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Null when the source does not say. */
  fiberG: number | null;
}

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

export interface Serving {
  label: string;
  grams: number;
}

export type FoodSource =
  | "philfct"
  | "usda_foundation"
  | "usda_sr_legacy"
  | "usda_fndds"
  | "custom"
  | "recipe"
  | "quick"
  | "estimate";

/** Anything that can be logged: a table food, an own food, a recipe, or a named quick add. */
export interface Food {
  /** Unique across kinds; two entries with the same key are the same food. */
  key: string;
  itemType: "food" | "recipe" | "quick";
  /** The food or recipe id; unset for quick adds. */
  id?: string;
  source: FoodSource;
  name: string;
  brand?: string;
  aliases: string[];
  /** Exactly one of these is set. */
  perHundred?: Macros;
  perServing?: Macros;
  servings: Serving[];
  ediblePct: number;
  isEstimate: boolean;
  /** Recipes logged by weight: what the pot came to. Estimated when the finished food was not weighed. */
  batch?: { grams: number; isEstimated: boolean };
}

/** How much, the way the user said it. `grams` is null when the weight is unknown. */
export interface Amount {
  quantity: number;
  unitLabel: string;
  grams: number | null;
}

/** One thing eaten, as the server stores it. */
export interface FoodLog extends Macros, Amount {
  clientId: string;
  localDate: string;
  meal: Meal;
  itemType: Food["itemType"];
  foodId?: string;
  recipeId?: string;
  name: string;
  brand?: string;
  perHundred?: Macros;
  perServing?: Macros;
  isEstimate: boolean;
  loggedAt: string;
}

export type FoodLogChanges = Partial<
  Pick<FoodLog, "localDate" | "meal" | "name" | "perServing"> & Amount
>;

/** An entry as shown: `waiting` is not on the server yet, `failed` was refused by it. */
export interface DayEntry extends FoodLog {
  sync: "saved" | "waiting" | "failed";
}

/** The user's answer to "is that all you ate?" for a day. */
export interface DayAnswer {
  localDate: string;
  isComplete: boolean;
}
