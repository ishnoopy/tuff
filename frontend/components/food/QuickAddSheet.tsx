"use client";

import { DateField } from "@/components/food/DateField";
import { FoodSheet } from "@/components/food/FoodSheet";
import { MealChips } from "@/components/food/MealChips";
import { NumberTile } from "@/components/food/NumberTile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseNumber } from "@/lib/food/amounts";
import { UNNAMED_QUICK_ADD } from "@/lib/food/logAgain";
import {
  formatNumber,
  kcalFromMacros,
  MAX_ENTRY_KCAL,
} from "@/lib/food/macros";
import type { Macros, Meal } from "@/lib/food/types";
import { useRef, useState } from "react";

const MAX_MACRO_GRAMS = 1000;

export interface QuickAddResult {
  name: string;
  macros: Macros;
  meal: Meal;
  localDate: string;
}

interface QuickAddSheetProps {
  /** Values to start from when editing, or just a name typed in search. */
  initial?: { name: string; macros?: Macros };
  meal: Meal;
  localDate: string;
  onClose: () => void;
  onSubmit: (result: QuickAddResult) => void;
  /** Set when editing an entry. */
  onDelete?: () => void;
}

const asText = (value: number | undefined) =>
  value === undefined ? "" : String(value);

/** Logs calories and macros with no food behind them. A named one comes back in "Log again". */
export function QuickAddSheet({
  initial,
  meal: initialMeal,
  localDate: initialDate,
  onClose,
  onSubmit,
  onDelete,
}: QuickAddSheetProps) {
  const kcalRef = useRef<HTMLInputElement>(null);
  const [kcal, setKcal] = useState(asText(initial?.macros?.kcal));
  const [protein, setProtein] = useState(asText(initial?.macros?.proteinG));
  const [carbs, setCarbs] = useState(asText(initial?.macros?.carbsG));
  const [fat, setFat] = useState(asText(initial?.macros?.fatG));
  const [name, setName] = useState(
    initial && initial.name !== UNNAMED_QUICK_ADD ? initial.name : "",
  );
  const [meal, setMeal] = useState(initialMeal);
  const [localDate, setLocalDate] = useState(initialDate);

  const grams = {
    proteinG: parseNumber(protein) ?? 0,
    carbsG: parseNumber(carbs) ?? 0,
    fatG: parseNumber(fat) ?? 0,
  };
  const worked = kcalFromMacros(grams);
  // Typed calories win, even when the macros disagree.
  const total = parseNumber(kcal) ?? worked;
  const isTooMuch =
    total > MAX_ENTRY_KCAL ||
    Object.values(grams).some((value) => value > MAX_MACRO_GRAMS);
  const canSave = (total > 0 || worked > 0) && !isTooMuch;

  const submit = () => {
    if (!canSave) return;
    onSubmit({
      name: name.trim() || UNNAMED_QUICK_ADD,
      macros: { kcal: total, ...grams, fiberG: null },
      meal,
      localDate,
    });
  };

  return (
    <FoodSheet
      title={onDelete ? "Edit quick add" : "Quick add"}
      description="Leave kcal empty to work it out from the macros."
      onClose={onClose}
      initialFocus={kcalRef}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <NumberTile
            ref={kcalRef}
            label="kcal"
            value={kcal}
            onChange={setKcal}
            placeholder={worked > 0 ? String(worked) : "0"}
          />
          <NumberTile
            label="Protein"
            unit="g"
            value={protein}
            onChange={setProtein}
          />
          <NumberTile
            label="Carbs"
            unit="g"
            value={carbs}
            onChange={setCarbs}
          />
          <NumberTile label="Fat" unit="g" value={fat} onChange={setFat} />
        </div>
        <Input
          type="text"
          aria-label="Name (optional)"
          placeholder="Name it to log it again"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <MealChips value={meal} onChange={setMeal} />
        {onDelete && <DateField value={localDate} onChange={setLocalDate} />}
        {isTooMuch && (
          <p role="alert" className="px-2 text-sm font-medium text-destructive">
            One entry can be at most 5,000 kcal and 1,000 g of a macro.
          </p>
        )}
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
            type="submit"
            className="h-14 flex-[2] text-base"
            disabled={!canSave}
          >
            {onDelete ? "Save" : `Add ${formatNumber(total)} kcal`}
          </Button>
        </div>
      </form>
    </FoodSheet>
  );
}
