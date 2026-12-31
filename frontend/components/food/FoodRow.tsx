"use client";

import { sourceLabel } from "@/lib/food/labels";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { formatAmount, formatNumber, macrosFor } from "@/lib/food/macros";
import { cn } from "@/lib/utils";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const TICK_MS = 1200;

/** The round `+`. Turns into a tick for a moment, so an add is confirmed where the thumb is. */
export function AddButton({
  label,
  onAdd,
}: {
  label: string;
  onAdd: () => void;
}) {
  const [isDone, setIsDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      aria-label={label}
      className="group flex w-16 shrink-0 cursor-pointer items-center justify-center self-stretch"
      onClick={() => {
        onAdd();
        setIsDone(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setIsDone(false), TICK_MS);
      }}
    >
      <span
        className={cn(
          "flex size-11 items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out group-active:scale-95",
          isDone
            ? "bg-secondary text-primary"
            : "bg-primary text-primary-foreground",
        )}
      >
        {isDone ? (
          <CheckIcon className="size-5" />
        ) : (
          <PlusIcon className="size-5" />
        )}
      </span>
    </button>
  );
}

interface FoodRowProps extends FoodWithAmount {
  /** What `+` does, for its spoken name. */
  verb?: "Log" | "Add" | "Use";
  onOpen: () => void;
  onAdd: () => void;
}

/** A food with an amount. The body opens the amount; `+` logs exactly what the row shows. */
export function FoodRow({
  food,
  amount,
  verb = "Log",
  onOpen,
  onAdd,
}: FoodRowProps) {
  const macros = macrosFor(food, amount);
  const amountText = formatAmount(amount);

  return (
    <li className="flex min-h-16 border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 leading-tight font-extrabold">
            {food.name}
          </span>
          <span className="mt-0.5 block text-xs font-medium text-muted-foreground tabular-nums">
            {[
              sourceLabel(food),
              `${formatNumber(macros.kcal)} kcal`,
              `${formatNumber(macros.proteinG)} g protein`,
              food.isEstimate && "est.",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums [word-spacing:-0.3em]">
          {amountText}
        </span>
      </button>
      <AddButton label={`${verb} ${amountText} of ${food.name}`} onAdd={onAdd} />
    </li>
  );
}

/** The card that rows of food sit in. */
export function FoodList({
  className,
  ...props
}: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "overflow-hidden rounded-[28px] border border-border bg-card",
        className,
      )}
      {...props}
    />
  );
}
