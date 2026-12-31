"use client";

import { FoodList, FoodRow } from "@/components/food/FoodRow";
import { FoodSearchField } from "@/components/food/FoodSearchField";
import { FoodSheet } from "@/components/food/FoodSheet";
import {
  amountFromTyped,
  amountIn,
  GRAMS,
  splitQuery,
} from "@/lib/food/amounts";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { searchFoods } from "@/lib/food/search";
import type { Food } from "@/lib/food/types";
import { type RefObject, useMemo } from "react";

interface FoodPickSheetProps {
  title: string;
  description: string;
  /** Foods to search, the user's own first. */
  lists: Food[][];
  query: string;
  onQueryChange: (query: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  /** What `+` does, for its spoken name. */
  verb: "Add" | "Use";
  onOpen: (row: FoodWithAmount) => void;
  onAdd: (row: FoodWithAmount) => void;
  onClose: () => void;
}

/** Search for one food, for screens other than the day's own search. Takes amounts too: "soy sauce 120". */
export function FoodPickSheet({
  title,
  description,
  lists,
  query,
  onQueryChange,
  searchRef,
  verb,
  onOpen,
  onAdd,
  onClose,
}: FoodPickSheetProps) {
  const { words, typed } = splitQuery(query);
  const rows = useMemo<FoodWithAmount[]>(
    () =>
      searchFoods(words, lists).map((food) => ({
        food,
        amount: typed
          ? amountFromTyped(food, typed)
          : amountIn(food, food.perServing ? 1 : 100, GRAMS),
      })),
    [words, typed, lists],
  );

  return (
    <FoodSheet
      title={title}
      description={description}
      onClose={onClose}
      initialFocus={searchRef}
    >
      <FoodSearchField
        ref={searchRef}
        value={query}
        onChange={onQueryChange}
        onDone={onClose}
      />
      {rows.length > 0 && (
        <FoodList aria-label="Search results" className="shrink-0">
          {rows.map((row) => (
            <FoodRow
              key={row.food.key}
              {...row}
              verb={verb}
              onOpen={() => onOpen(row)}
              onAdd={() => onAdd(row)}
            />
          ))}
        </FoodList>
      )}
      <p role="status" className="px-2 text-sm font-medium">
        {words && rows.length === 0 && `No match for “${words}”.`}
      </p>
    </FoodSheet>
  );
}
