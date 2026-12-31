import type { Meal } from "@/lib/food/types";

interface SearchHandoff {
  /** The meal search was adding to when the user left for a form. */
  meal?: Meal | null;
  /** The food the form just made, to open as soon as search is back. */
  foodKey?: string;
}

let current: SearchHandoff = {};

/** Notes something for the search screen to pick up when the user returns to it. Lost on reload, which is fine. */
export function leaveForSearch(note: SearchHandoff) {
  current = { ...current, ...note };
}

export const readSearchHandoff = () => current;

export function clearSearchHandoff() {
  current = {};
}
