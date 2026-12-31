import type { Food, Macros } from "@/lib/food/types";

/** Named calories and macros with no food behind them. */
export const quickFood = (name: string, macros: Macros): Food => ({
  key: `quick:${name.toLowerCase()}`,
  itemType: "quick",
  source: "quick",
  name,
  aliases: [],
  perServing: macros,
  servings: [],
  ediblePct: 100,
  isEstimate: false,
});
