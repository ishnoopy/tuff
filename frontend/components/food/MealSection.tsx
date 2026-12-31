"use client";

import { FoodList } from "@/components/food/FoodRow";
import { Button } from "@/components/ui/button";
import { formatAmount, formatNumber, sumMacros } from "@/lib/food/macros";
import { MEAL_LABELS } from "@/lib/food/meals";
import type { DayEntry, Meal } from "@/lib/food/types";
import { CloudOffIcon, PlusIcon } from "lucide-react";

interface MealSectionProps {
  meal: Meal;
  entries: DayEntry[];
  onAdd: () => void;
  onOpen: (entry: DayEntry) => void;
  onRetry: (entry: DayEntry) => void;
  onDiscard: (entry: DayEntry) => void;
}

/** One meal of the day. An empty one is a single thin row, so a gap is easy to spot. */
export function MealSection({
  meal,
  entries,
  onAdd,
  onOpen,
  onRetry,
  onDiscard,
}: MealSectionProps) {
  const label = MEAL_LABELS[meal];

  if (entries.length === 0) {
    return (
      <button
        type="button"
        onClick={onAdd}
        className="flex h-12 w-full cursor-pointer items-center gap-2 rounded-full border border-dashed border-muted-foreground/50 px-4 text-sm font-extrabold transition-transform duration-150 ease-out active:scale-[0.98]"
      >
        <PlusIcon className="size-4" />
        {label}
      </button>
    );
  }

  const totals = sumMacros(entries);
  return (
    <section aria-label={label} className="space-y-1">
      <div className="flex items-center gap-2 pl-2">
        <h2 className="text-xl font-black">{label}</h2>
        <p className="min-w-0 flex-1 text-sm font-medium text-muted-foreground tabular-nums">
          {formatNumber(totals.kcal)} kcal · {formatNumber(totals.proteinG)} g
          protein
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Add to ${label.toLowerCase()}`}
          onClick={onAdd}
        >
          <PlusIcon className="size-5" />
        </Button>
      </div>
      <FoodList>
        {entries.map((entry) => (
          <li
            key={entry.clientId}
            className="border-t border-border first:border-t-0"
          >
            <button
              type="button"
              onClick={() => onOpen(entry)}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left"
            >
              <span className="line-clamp-2 min-w-0 flex-1 leading-tight font-extrabold">
                {entry.name}
                {entry.isEstimate && (
                  <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                    est.
                  </span>
                )}
              </span>
              {entry.sync === "waiting" && (
                <CloudOffIcon
                  role="img"
                  aria-label="Waiting to sync"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              )}
              <span className="shrink-0 font-mono text-sm font-medium tabular-nums [word-spacing:-0.3em]">
                {formatAmount(entry)}
              </span>
              <span className="w-12 shrink-0 text-right font-mono text-sm font-semibold tabular-nums">
                {formatNumber(entry.kcal)}
              </span>
            </button>
            {entry.sync === "failed" && (
              <div className="flex items-center gap-1 pb-2 pl-4">
                <p className="flex-1 text-sm font-medium text-destructive">
                  Couldn&apos;t save
                </p>
                <Button variant="ghost" onClick={() => onRetry(entry)}>
                  Retry
                </Button>
                <Button variant="ghost" onClick={() => onDiscard(entry)}>
                  Remove
                </Button>
              </div>
            )}
          </li>
        ))}
      </FoodList>
    </section>
  );
}
