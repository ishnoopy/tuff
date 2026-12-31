import { useFoodLogActions } from "@/hooks/query/useFoodLog";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { formatAmount, formatNumber, macrosFor } from "@/lib/food/macros";
import type {
  Amount,
  DayEntry,
  Food,
  FoodLog,
  FoodLogChanges,
  Meal,
} from "@/lib/food/types";
import { MEAL_LABELS } from "@/lib/food/meals";
import { toast } from "sonner";

const UNDO_MS = 5000;

const undoToast = (message: string, onUndo: () => void) =>
  toast(message, {
    duration: UNDO_MS,
    action: { label: "Undo", onClick: onUndo },
  });

/** Which day and meal new entries go to. */
export interface LogTarget {
  localDate: string;
  meal: Meal;
}

const newEntry = (
  food: Food,
  amount: Amount,
  { localDate, meal }: LogTarget,
  loggedAt = new Date(),
): FoodLog => ({
  ...macrosFor(food, amount),
  ...amount,
  clientId: crypto.randomUUID(),
  localDate,
  meal,
  itemType: food.itemType,
  ...(food.itemType === "food" && { foodId: food.id }),
  ...(food.itemType === "recipe" && { recipeId: food.id }),
  name: food.name,
  brand: food.brand,
  perHundred: food.perHundred,
  perServing: food.perServing,
  isEstimate: food.isEstimate,
  loggedAt: loggedAt.toISOString(),
});

/** Hook with what a tap does: change the log at once and offer Undo. */
export function useFoodLogging() {
  const { create, update, remove, answer, retry, discard } =
    useFoodLogActions();

  const undoCreate = (entries: FoodLog[]) =>
    entries.forEach(({ clientId }) => remove({ clientId }));

  /** Logs a food without a message, for screens that show their own Undo. */
  const logFood = (food: Food, amount: Amount, target: LogTarget) => {
    const entry = newEntry(food, amount, target);
    create(entry);
    return entry;
  };

  const showAdded = (entry: FoodLog) =>
    undoToast(
      `${MEAL_LABELS[entry.meal]}: added ${formatAmount(entry)} ${entry.name}`,
      () => undoCreate([entry]),
    );

  /** Logs several foods at once, without a message. */
  const logFoods = (rows: FoodWithAmount[], target: LogTarget) => {
    const start = Date.now();
    const entries = rows.map(({ food, amount }, index) =>
      // A millisecond apart, so they keep their order.
      newEntry(food, amount, target, new Date(start + index)),
    );
    entries.forEach((entry) => create(entry));
    return entries;
  };

  const showAllAdded = (entries: FoodLog[], meal: Meal) => {
    const kcal = entries.reduce((sum, entry) => sum + entry.kcal, 0);
    undoToast(
      `${MEAL_LABELS[meal]}: added ${entries.length} ${entries.length === 1 ? "item" : "items"} · ${formatNumber(kcal)} kcal`,
      () => undoCreate(entries),
    );
  };

  /** Logs the same things again on another day or meal. */
  const copyEntries = (entries: FoodLog[], target: LogTarget) => {
    const start = Date.now();
    const copies = entries.map((entry, index) => ({
      ...withoutSync(entry),
      ...target,
      clientId: crypto.randomUUID(),
      // A millisecond apart, so the copies keep the order of the originals.
      loggedAt: new Date(start + index).toISOString(),
    }));
    copies.forEach((copy) => create(copy));
    showAllAdded(copies, target.meal);
  };

  const changeEntry = (entry: DayEntry, changes: FoodLogChanges) => {
    update({ clientId: entry.clientId, changes });
    const before = Object.fromEntries(
      Object.keys(changes).map((key) => [key, entry[key as keyof FoodLog]]),
    ) as FoodLogChanges;
    undoToast(`Updated ${entry.name}`, () =>
      update({ clientId: entry.clientId, changes: before }),
    );
  };

  const deleteEntry = (entry: DayEntry) => {
    // A refused entry never reached the server, so there is nothing there to delete.
    if (entry.sync === "failed") discard(entry.clientId);
    remove({ clientId: entry.clientId });
    undoToast(`Removed ${entry.name}`, () => create(withoutSync(entry)));
  };

  return {
    logFood,
    showAdded,
    logFoods,
    showAllAdded,
    undoCreate,
    copyEntries,
    changeEntry,
    deleteEntry,
    answerDay: answer,
    retryEntry: retry,
    discardEntry: discard,
  };
}

/** `sync` describes this device's queue, so it is never sent or stored. */
function withoutSync(entry: FoodLog | DayEntry): FoodLog {
  const copy = { ...entry };
  if ("sync" in copy) delete (copy as Partial<DayEntry>).sync;
  return copy;
}
