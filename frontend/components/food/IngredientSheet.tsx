"use client";

import { AmountPicker, useAmountInput } from "@/components/food/AmountPicker";
import { FoodPickSheet } from "@/components/food/FoodPickSheet";
import { FoodSheet } from "@/components/food/FoodSheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { amountIn, GRAMS } from "@/lib/food/amounts";
import { describeSource } from "@/lib/food/labels";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { formatNumber } from "@/lib/food/macros";
import { ingredientMacros, type RecipeIngredient } from "@/lib/food/recipe";
import type { Food } from "@/lib/food/types";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

const BATCH_LIMITS = { grams: 50_000, kcal: Infinity };

const toIngredient = (
  food: Food,
  grams: number,
  ediblePct: number,
): RecipeIngredient => ({
  foodId: food.id as string,
  name: food.name,
  grams,
  ediblePct,
  perHundred: food.perHundred as RecipeIngredient["perHundred"],
  isEstimate: food.isEstimate,
});

interface IngredientSearchProps {
  /** Foods to search, the user's own first. Recipes are left out: they cannot be nested. */
  lists: Food[][];
  /** How many ingredients the recipe has. */
  count: number;
  onAdd: (ingredient: RecipeIngredient) => void;
  onClose: () => void;
}

/** Finds and adds ingredients one after another without closing. */
export function IngredientSearchSheet({
  lists,
  count,
  onAdd,
  onClose,
}: IngredientSearchProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<FoodWithAmount | null>(null);

  const add = (ingredient: RecipeIngredient) => {
    onAdd(ingredient);
    // In the same tap, or iPhones do not raise the keyboard for the next one.
    flushSync(() => {
      setPicked(null);
      setQuery("");
    });
    searchRef.current?.focus();
  };

  if (picked) {
    return (
      <IngredientAmountSheet
        key={picked.food.key}
        food={picked.food}
        initial={{ grams: picked.amount.grams ?? 100, ediblePct: 100 }}
        onClose={() => setPicked(null)}
        onSubmit={add}
      />
    );
  }

  return (
    <FoodPickSheet
      title="Add ingredients"
      description={
        count === 0
          ? "Raw and weighed. Try chicken thigh 1000."
          : `${count} in the recipe`
      }
      lists={lists}
      query={query}
      onQueryChange={setQuery}
      searchRef={searchRef}
      verb="Add"
      onOpen={(row) => flushSync(() => setPicked(row))}
      onAdd={(row) => add(toIngredient(row.food, row.amount.grams ?? 100, 100))}
      onClose={onClose}
    />
  );
}

interface IngredientAmountProps {
  food: Food;
  initial: Pick<RecipeIngredient, "grams" | "ediblePct">;
  onClose: () => void;
  onSubmit: (ingredient: RecipeIngredient) => void;
  /** Set when the ingredient is already in the recipe. */
  onRemove?: () => void;
}

/** Sets the weight of one ingredient, and whether that weight has bone or peel in it. */
export function IngredientAmountSheet({
  food,
  initial,
  onClose,
  onSubmit,
  onRemove,
}: IngredientAmountProps) {
  const [ediblePct, setEdiblePct] = useState(initial.ediblePct);
  // What the amount comes to has to leave the bone out too.
  const edible = useMemo<Food>(
    () => ({
      ...food,
      perHundred:
        food.perHundred &&
        ingredientMacros({
          perHundred: food.perHundred,
          grams: 100,
          ediblePct,
        }),
    }),
    [food, ediblePct],
  );
  const input = useAmountInput(
    edible,
    amountIn(food, initial.grams, GRAMS),
    BATCH_LIMITS,
  );
  const submit = () => {
    if (input.isReady) {
      onSubmit(toIngredient(food, input.amount.grams as number, ediblePct));
    }
  };

  return (
    <FoodSheet
      title={food.name}
      description={describeSource(food)}
      onClose={onClose}
      initialFocus={input.inputRef}
    >
      <AmountPicker food={edible} input={input} onDone={submit} />
      {food.ediblePct < 100 && (
        <label className="flex min-h-11 items-center justify-between gap-3 px-2 text-sm font-medium">
          <span>
            Weighed with bone, shell or peel
            <span className="block text-muted-foreground">
              {formatNumber(food.ediblePct)}% of it is eaten
            </span>
          </span>
          <Switch
            checked={ediblePct < 100}
            onCheckedChange={(isOn) =>
              setEdiblePct(isOn ? food.ediblePct : 100)
            }
          />
        </label>
      )}
      <div className="flex gap-2">
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            className="h-14 flex-1 text-base text-destructive"
            onClick={onRemove}
          >
            Remove
          </Button>
        )}
        <Button
          type="button"
          className="h-14 flex-[2] text-base"
          disabled={!input.isReady}
          onClick={submit}
        >
          {onRemove ? "Save" : "Add to recipe"}
        </Button>
      </div>
    </FoodSheet>
  );
}
