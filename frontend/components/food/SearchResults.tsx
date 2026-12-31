"use client";

import { FoodList, FoodRow } from "@/components/food/FoodRow";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { amountFromTyped, firstAmount, splitQuery } from "@/lib/food/amounts";
import { isMealText } from "@/lib/food/mealDraft";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import { searchFoods } from "@/lib/food/search";
import type { Food } from "@/lib/food/types";
import { CookingPotIcon, PlusIcon, SparklesIcon, ZapIcon } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

const MAX_RECENT_ROWS = 30;

interface SearchResultsProps {
  query: string;
  /** Foods logged lately, best first, with the amount to offer. */
  recent: FoodWithAmount[];
  /** The user's own foods and recipes. */
  mine: Food[];
  table: { foods: Food[]; isPending: boolean; isError: boolean; refetch: () => void };
  onOpen: (row: FoodWithAmount) => void;
  onAdd: (row: FoodWithAmount) => void;
  onQuickAdd: (name: string) => void;
  /** Reads the text as a whole meal. Unset when AI drafts are not available. */
  onDraft?: (text: string) => void;
  /** Called before leaving for the new food or recipe form. */
  onLeave: () => void;
}

/** Foods matching the query, or everything logged lately while it is empty. */
export function SearchResults({
  query,
  recent,
  mine,
  table,
  onOpen,
  onAdd,
  onQuickAdd,
  onDraft,
  onLeave,
}: SearchResultsProps) {
  const { words, typed } = splitQuery(query);
  const recentFoods = useMemo(() => recent.map(({ food }) => food), [recent]);

  const rows = useMemo<FoodWithAmount[]>(() => {
    if (!words) return recent.slice(0, MAX_RECENT_ROWS);
    const lastAmounts = new Map(
      recent.map(({ food, amount }) => [food.key, amount]),
    );
    return searchFoods(words, [recentFoods, mine, table.foods]).map((food) => ({
      food,
      amount: typed
        ? amountFromTyped(food, typed)
        : (lastAmounts.get(food.key) ?? firstAmount(food)),
    }));
  }, [words, typed, recent, recentFoods, mine, table.foods]);

  const isMeal = onDraft !== undefined && isMealText(query);

  return (
    <div className="space-y-3">
      {isMeal && (
        <Button
          className="h-14 w-full justify-start"
          onClick={() => onDraft(query.trim())}
        >
          <SparklesIcon />
          <span className="truncate">Log as a meal: “{query.trim()}”</span>
        </Button>
      )}
      {rows.length > 0 && (
        <FoodList aria-label={words ? "Search results" : "Logged lately"}>
          {rows.map((row) => (
            <FoodRow
              key={row.food.key}
              {...row}
              onOpen={() => onOpen(row)}
              onAdd={() => onAdd(row)}
            />
          ))}
        </FoodList>
      )}

      {table.isPending && (
        <div aria-busy="true" className="space-y-2">
          <span className="sr-only">Loading foods</span>
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {table.isError && (
        <div className="flex items-center justify-between gap-2 px-2">
          <p className="text-sm font-medium">
            The food list didn&apos;t load. Quick add still works.
          </p>
          <Button variant="outline" onClick={table.refetch}>
            Try again
          </Button>
        </div>
      )}

      <p role="status" className="px-2 text-sm font-medium">
        {rows.length === 0 &&
          !table.isPending &&
          !isMeal &&
          (words
            ? `No match for “${words}”.`
            : "Type a food. Add a number to set the amount.")}
      </p>

      <Button
        variant="outline"
        className="h-12 w-full justify-start"
        onClick={() => onQuickAdd(words)}
      >
        <ZapIcon />
        <span className="truncate">
          {words ? `Quick add “${words}”` : "Quick add"}
        </span>
      </Button>
      <Button
        asChild
        variant="outline"
        className="h-12 w-full justify-start"
      >
        <Link
          href={`/food/foods/new${words ? `?name=${encodeURIComponent(words)}` : ""}`}
          onClick={onLeave}
        >
          <PlusIcon />
          <span className="truncate">
            {words ? `Create “${words}” from a label` : "New food from a label"}
          </span>
        </Link>
      </Button>
      <Button
        asChild
        variant="outline"
        className="h-12 w-full justify-start"
      >
        <Link
          href={`/food/recipes/new?name=${encodeURIComponent(words)}`}
          onClick={onLeave}
        >
          <CookingPotIcon />
          <span className="truncate">
            {words ? `Create “${words}” as a recipe` : "New recipe"}
          </span>
        </Link>
      </Button>
    </div>
  );
}
