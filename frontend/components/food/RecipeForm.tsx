"use client";

import { Chip, ChipRow } from "@/components/food/Chip";
import { FoodList } from "@/components/food/FoodRow";
import { FormHeader } from "@/components/food/FormHeader";
import {
  IngredientAmountSheet,
  IngredientSearchSheet,
} from "@/components/food/IngredientSheet";
import { NumberTile } from "@/components/food/NumberTile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useArchiveRecipe, useSaveRecipe } from "@/hooks/query/useRecipes";
import { useFoods } from "@/hooks/useFoods";
import { useGoBack } from "@/hooks/useGoBack";
import { formatNumber } from "@/lib/food/macros";
import { createObjectId } from "@/lib/food/ownFood";
import {
  checkYield,
  ingredientMacros,
  rawWeight,
  type Recipe,
  type RecipeIngredient,
  recipeTotal,
  valuesOf,
} from "@/lib/food/recipe";
import {
  draftFromRecipe,
  emptyDraft,
  NEW_RECIPE,
  readDraft,
  type RecipeDraft,
  recipeFromDraft,
  removeDraft,
  writeDraft,
} from "@/lib/food/recipeDraft";
import { leaveForSearch } from "@/lib/food/searchHandoff";
import type { Food } from "@/lib/food/types";
import { PlusIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

type OpenSheet = { type: "search" } | { type: "amount"; index: number };

/** The food behind an ingredient, for when it is gone from the tables or they have not loaded. */
const foodFromIngredient = (ingredient: RecipeIngredient): Food => ({
  key: `food:${ingredient.foodId}`,
  itemType: "food",
  id: ingredient.foodId,
  source: "custom",
  name: ingredient.name,
  aliases: [],
  perHundred: ingredient.perHundred,
  servings: [],
  ediblePct: ingredient.ediblePct,
  isEstimate: ingredient.isEstimate,
});

interface RecipeFormProps {
  /** Set when editing or cooking it again. */
  recipe?: Recipe;
  /** What was typed in search. */
  initialName?: string;
}

/**
 * Turns weighed ingredients and one cooked weight into something to log.
 * Plain state, not a form library: the state is the draft, stored on every change.
 */
export function RecipeForm({ recipe, initialName }: RecipeFormProps) {
  const goBack = useGoBack("/food");
  const save = useSaveRecipe();
  const archive = useArchiveRecipe();
  const { table, ownFoods, byKey } = useFoods();

  const draftKey = recipe?.id ?? NEW_RECIPE;
  const [restored] = useState(() => readDraft(draftKey));
  const [isRestored, setIsRestored] = useState(restored !== undefined);
  const [draft, setDraft] = useState<RecipeDraft>(
    () =>
      restored ??
      (recipe ? draftFromRecipe(recipe) : emptyDraft(initialName)),
  );
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  /** New for each sheet, or one still sliding away would be reused for the next. */
  const [sheetKey, setSheetKey] = useState(0);
  const [showProblems, setShowProblems] = useState(false);

  // Held in a ref too, so Undo in a toast works on the draft as it is by then.
  const latest = useRef(draft);
  const show = (next: RecipeDraft) => {
    latest.current = next;
    setDraft(next);
  };
  const change = (changes: Partial<RecipeDraft>) => {
    show({ ...latest.current, ...changes });
    writeDraft(draftKey, latest.current);
  };
  const changeIngredients = (
    update: (ingredients: RecipeIngredient[]) => RecipeIngredient[],
  ) => change({ ingredients: update(latest.current.ingredients) });
  const startOver = () => {
    removeDraft(draftKey);
    show(recipe ? draftFromRecipe(recipe) : emptyDraft(initialName));
    setIsRestored(false);
  };

  // A food corrected since the last batch counts with its new values.
  const ingredients = draft.ingredients.map((ingredient) => {
    const food = byKey.get(`food:${ingredient.foodId}`);
    return food?.perHundred
      ? { ...ingredient, name: food.name, perHundred: food.perHundred }
      : ingredient;
  });
  const lists = useMemo(() => [ownFoods, table.foods], [ownFoods, table.foods]);

  const values = { ...recipeFromDraft(draft), ingredients };
  const hasIngredients = ingredients.length > 0;
  const yieldCheck = hasIngredients ? checkYield(values) : null;
  const nameProblem = values.name ? null : "Add a name.";
  const ingredientProblem = hasIngredients ? null : "Add an ingredient.";

  // Drawn before the tap ends, so the sheet can focus its field while the keyboard may still open.
  const openSheet = (next: OpenSheet) => {
    toast.dismiss();
    flushSync(() => {
      setSheetKey((key) => key + 1);
      setSheet(next);
    });
  };

  const submit = () => {
    if (nameProblem || ingredientProblem || yieldCheck?.kind === "error") {
      setShowProblems(true);
      return;
    }
    const id = recipe?.id ?? createObjectId();
    save({ id, ...values });
    removeDraft(draftKey);
    // Search opens it at once to log a portion.
    leaveForSearch({ foodKey: `recipe:${id}` });
    goBack();
  };

  const removeIngredient = (index: number) => {
    const removed = draft.ingredients[index];
    setSheet(null);
    changeIngredients((list) => list.filter((_, i) => i !== index));
    toast(`Removed ${removed.name}`, {
      action: {
        label: "Undo",
        onClick: () =>
          changeIngredients((list) => list.toSpliced(index, 0, removed)),
      },
    });
  };

  const editing =
    sheet?.type === "amount" ? ingredients[sheet.index] : undefined;

  return (
    <div className="space-y-4">
      <FormHeader
        title={recipe ? "Edit recipe" : "New recipe"}
        action={
          <Button type="button" onClick={submit}>
            Save
          </Button>
        }
      />
      {isRestored && (
        <div className="flex items-center justify-between gap-2 pl-2">
          <p className="text-sm font-medium">Picked up where you left off.</p>
          <Button variant="outline" onClick={startOver}>
            Start over
          </Button>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="recipe-name" className="px-2 font-extrabold">
          Name
        </Label>
        <Input
          id="recipe-name"
          value={draft.name}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="Chicken adobo"
          onChange={(event) => change({ name: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        {showProblems && <Problem message={nameProblem} />}
      </div>

      <section aria-labelledby="ingredients" className="space-y-2">
        <h2 id="ingredients" className="px-2 text-lg font-black">
          Ingredients
        </h2>
        {hasIngredients ? (
          <FoodList aria-label="Ingredients">
            {ingredients.map((ingredient, index) => (
              <IngredientRow
                key={`${ingredient.foodId}-${index}`}
                ingredient={ingredient}
                onOpen={() => openSheet({ type: "amount", index })}
              />
            ))}
          </FoodList>
        ) : (
          <p className="px-2 text-sm font-medium">
            Add what goes in the pot, raw and weighed.
          </p>
        )}
        {showProblems && <Problem message={ingredientProblem} />}
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full"
          onClick={() => openSheet({ type: "search" })}
        >
          <PlusIcon /> Add ingredients
        </Button>
      </section>

      <fieldset className="space-y-2">
        <legend className="mb-2 px-2 text-lg font-black">Cooked</legend>
        <div className="grid grid-cols-2 gap-2">
          <NumberTile
            label="Weight"
            unit="g"
            placeholder="?"
            value={draft.scale}
            onChange={(scale) => change({ scale })}
          />
          <NumberTile
            label="Pot"
            unit="g"
            placeholder="none"
            value={draft.pot}
            onChange={(pot) => change({ pot })}
          />
          <NumberTile
            label="Water in"
            unit="g"
            placeholder="none"
            value={draft.water}
            onChange={(water) => change({ water })}
          />
          <NumberTile
            label="Servings"
            placeholder="?"
            value={draft.servings}
            onChange={(servings) => change({ servings })}
          />
        </div>
        <p className="px-2 text-sm font-medium text-muted-foreground text-pretty">
          Weigh the finished food. Weighed it in the pot? Fill in the empty
          pot&apos;s weight too.
        </p>
        <ChipRow role="group" aria-label="What was weighed">
          <Chip
            pressed={draft.yieldKind === "all"}
            onClick={() => change({ yieldKind: "all" })}
          >
            Everything
          </Chip>
          <Chip
            pressed={draft.yieldKind === "solids"}
            onClick={() => change({ yieldKind: "solids" })}
          >
            Solids, no broth
          </Chip>
        </ChipRow>
        {draft.yieldKind === "solids" && (
          <p className="px-2 text-sm font-medium text-muted-foreground text-pretty">
            Drain your plate before weighing it too. The broth isn&apos;t
            counted.
          </p>
        )}
        {yieldCheck?.kind === "error" ? (
          <Problem message={yieldCheck.message} />
        ) : (
          yieldCheck && (
            <p role="status" className="px-2 text-sm font-medium">
              {yieldCheck.message}
            </p>
          )
        )}
      </fieldset>

      {hasIngredients && yieldCheck?.kind !== "error" && (
        <ResultPanel recipe={values} />
      )}

      {recipe && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          onClick={() =>
            archive.mutate(recipe.id, {
              onSuccess: () => {
                removeDraft(draftKey);
                toast("Recipe removed. Past entries are kept.");
                goBack();
              },
            })
          }
        >
          Remove this recipe
        </Button>
      )}

      {sheet?.type === "search" && (
        <IngredientSearchSheet
          key={sheetKey}
          lists={lists}
          count={ingredients.length}
          onClose={() => setSheet(null)}
          onAdd={(ingredient) =>
            changeIngredients((list) => [...list, ingredient])
          }
        />
      )}
      {sheet?.type === "amount" && editing && (
        <IngredientAmountSheet
          key={sheetKey}
          food={
            byKey.get(`food:${editing.foodId}`) ?? foodFromIngredient(editing)
          }
          initial={editing}
          onClose={() => setSheet(null)}
          onRemove={() => removeIngredient(sheet.index)}
          onSubmit={(ingredient) => {
            setSheet(null);
            changeIngredients((list) => list.with(sheet.index, ingredient));
          }}
        />
      )}
    </div>
  );
}

function IngredientRow({
  ingredient,
  onOpen,
}: {
  ingredient: RecipeIngredient;
  onOpen: () => void;
}) {
  return (
    <li className="border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 leading-tight font-extrabold">
            {ingredient.name}
          </span>
          {ingredient.ediblePct < 100 && (
            <span className="block text-xs font-medium text-muted-foreground">
              with bone, shell or peel
            </span>
          )}
        </span>
        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
          {formatNumber(ingredient.grams)} g
        </span>
        <span className="w-14 shrink-0 text-right font-mono text-sm font-semibold tabular-nums">
          {formatNumber(Math.round(ingredientMacros(ingredient).kcal))}
        </span>
      </button>
    </li>
  );
}

/** What the recipe comes to, in the unit it will be logged in. */
function ResultPanel({ recipe }: { recipe: Omit<Recipe, "id"> }) {
  const { perHundred, perServing, batch } = valuesOf(recipe);
  const values = perHundred ?? perServing;
  const total = recipeTotal(recipe.ingredients);
  if (!values) return null;

  return (
    <div
      aria-live="polite"
      className="space-y-2 rounded-[28px] bg-secondary p-5 text-secondary-foreground"
    >
      <p className="flex items-baseline gap-2">
        <span className="font-mono text-4xl leading-none font-semibold text-primary tabular-nums">
          {formatNumber(Math.round(values.kcal))}
        </span>
        <span className="text-sm font-extrabold">
          {perHundred ? "kcal per 100 g cooked" : "kcal per serving"}
        </span>
      </p>
      <p className="text-sm font-extrabold tabular-nums">
        Protein {formatNumber(values.proteinG)} g · Carbs{" "}
        {formatNumber(values.carbsG)} g · Fat {formatNumber(values.fatG)} g
      </p>
      <p className="text-xs font-medium tabular-nums">
        Whole batch {formatNumber(Math.round(total.kcal))} kcal from{" "}
        {formatNumber(rawWeight(recipe))} g raw
      </p>
      {batch?.isEstimated && (
        <p className="text-sm font-medium text-pretty">
          No cooked weight yet, so this uses the raw weight. It reads low if
          water cooks off.
        </p>
      )}
    </div>
  );
}

function Problem({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="px-2 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}
