"use client";

import { AddButton, FoodList, FoodRow } from "@/components/food/FoodRow";
import { Button } from "@/components/ui/button";
import { addDays, dayTitle } from "@/lib/food/dates";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { formatNumber, sumMacros } from "@/lib/food/macros";
import { MEAL_LABELS } from "@/lib/food/meals";
import type { FoodLog, Meal } from "@/lib/food/types";

const ROWS_ON_HOME = 5;

interface LogAgainProps {
  rows: FoodWithAmount[];
  /** The same meal one day earlier; empty when there is nothing to repeat. */
  previousMeal: FoodLog[];
  meal: Meal;
  localDate: string;
  today: string;
  onOpen: (row: FoodWithAmount) => void;
  onAdd: (row: FoodWithAmount) => void;
  onCopyMeal: () => void;
  onShowMore: () => void;
}

/** One-tap repeats: the whole meal from the day before, then single foods. */
export function LogAgain({
  rows,
  previousMeal,
  meal,
  localDate,
  today,
  onOpen,
  onAdd,
  onCopyMeal,
  onShowMore,
}: LogAgainProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-[28px] border border-border bg-card p-4 text-sm font-medium">
        Foods you log show up here for one-tap repeats.
      </p>
    );
  }

  const day = dayTitle(addDays(localDate, -1), today);
  const mealTitle = `${day}'s ${MEAL_LABELS[meal].toLowerCase()}`;
  const names = previousMeal.map(({ name }) => name).join(", ");

  return (
    <div className="space-y-1">
      <FoodList>
        {previousMeal.length > 0 && (
          <li className="flex min-h-16">
            <div className="min-w-0 flex-1 py-2.5 pl-4">
              <p className="leading-tight font-extrabold">{mealTitle}</p>
              <p className="mt-0.5 line-clamp-2 text-xs font-medium text-muted-foreground tabular-nums">
                {previousMeal.length}{" "}
                {previousMeal.length === 1 ? "item" : "items"} ·{" "}
                {formatNumber(sumMacros(previousMeal).kcal)} kcal · {names}
              </p>
            </div>
            <AddButton label={`Log ${mealTitle} again`} onAdd={onCopyMeal} />
          </li>
        )}
        {rows.slice(0, ROWS_ON_HOME).map((row) => (
          <FoodRow
            key={row.food.key}
            {...row}
            onOpen={() => onOpen(row)}
            onAdd={() => onAdd(row)}
          />
        ))}
      </FoodList>
      {rows.length > ROWS_ON_HOME && (
        <Button variant="ghost" className="w-full" onClick={onShowMore}>
          Show more
        </Button>
      )}
    </div>
  );
}
