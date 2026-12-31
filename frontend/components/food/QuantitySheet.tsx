"use client";

import { AmountPicker, useAmountInput } from "@/components/food/AmountPicker";
import { DateField } from "@/components/food/DateField";
import { FoodSheet } from "@/components/food/FoodSheet";
import { MealChips } from "@/components/food/MealChips";
import { Button } from "@/components/ui/button";
import { describeSource } from "@/lib/food/labels";
import { formatNumber } from "@/lib/food/macros";
import { MEAL_LABELS } from "@/lib/food/meals";
import type { Amount, Food, Meal } from "@/lib/food/types";
import Link from "next/link";
import { useState } from "react";

export interface QuantityResult {
  amount: Amount;
  meal: Meal;
  localDate: string;
}

interface QuantitySheetProps {
  food: Food;
  /** Prefilled and selected, so accepting it takes one tap and typing replaces it. */
  initialAmount: Amount;
  meal: Meal;
  localDate: string;
  /** True when `initialAmount` is what was logged last time; it then gets its own chip. */
  isLastAmount?: boolean;
  /** Page to change the food itself, for the user's own foods and recipes. */
  editHref?: string;
  onClose: () => void;
  onSubmit: (result: QuantityResult) => void;
  /** Set when editing an entry: adds Delete and the date, and the button reads Save. */
  onDelete?: () => void;
}

/** Sets how much of a food was eaten, showing what that comes to as it is typed. */
export function QuantitySheet({
  food,
  initialAmount,
  meal: initialMeal,
  localDate: initialDate,
  isLastAmount = false,
  editHref,
  onClose,
  onSubmit,
  onDelete,
}: QuantitySheetProps) {
  const input = useAmountInput(food, initialAmount);
  const [meal, setMeal] = useState(initialMeal);
  const [localDate, setLocalDate] = useState(initialDate);

  const submit = () => {
    if (input.isReady) onSubmit({ amount: input.amount, meal, localDate });
  };

  return (
    <FoodSheet
      title={food.name}
      description={describeSource(food)}
      onClose={onClose}
      initialFocus={input.inputRef}
    >
      <AmountPicker
        food={food}
        input={input}
        lastAmount={isLastAmount ? initialAmount : undefined}
        onDone={submit}
      />

      <MealChips value={meal} onChange={setMeal} />
      {onDelete && <DateField value={localDate} onChange={setLocalDate} />}

      <div className="flex gap-2">
        {onDelete && (
          <Button
            type="button"
            variant="ghost"
            className="h-14 flex-1 text-base text-destructive"
            onClick={onDelete}
          >
            Delete
          </Button>
        )}
        <Button
          type="button"
          className="h-14 flex-[2] text-base"
          disabled={!input.isReady}
          onClick={submit}
        >
          {onDelete
            ? "Save"
            : `Add to ${MEAL_LABELS[meal].toLowerCase()} · ${formatNumber(input.macros.kcal)} kcal`}
        </Button>
      </div>
      {editHref && (
        <Button asChild variant="link" className="self-start">
          <Link href={editHref} replace>
            {food.itemType === "recipe"
              ? "Cooked a new batch? Update it"
              : `Edit ${food.name}`}
          </Link>
        </Button>
      )}
    </FoodSheet>
  );
}
