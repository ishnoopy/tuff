"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { dayTitle } from "@/lib/food/dates";
import { MEAL_LABELS } from "@/lib/food/meals";
import { type Meal, MEALS } from "@/lib/food/types";
import { cn } from "@/lib/utils";
import { ChevronDownIcon } from "lucide-react";

interface MealPickerProps {
  /** Words before the meal, such as "Log again to". */
  prefix: string;
  meal: Meal;
  onChange: (meal: Meal) => void;
  localDate: string;
  today: string;
  className?: string;
}

/** Says where the rows below will log to, always, and lets a tap change it. */
export function MealPicker({
  prefix,
  meal,
  onChange,
  localDate,
  today,
  className,
}: MealPickerProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex min-h-11 cursor-pointer items-center gap-1 text-left font-black",
            className,
          )}
        >
          <span>
            {prefix} {MEAL_LABELS[meal]}
            {localDate !== today && `, ${dayTitle(localDate, today)}`}
          </span>
          <ChevronDownIcon className="size-5 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {MEALS.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => onChange(option)}>
            {MEAL_LABELS[option]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
