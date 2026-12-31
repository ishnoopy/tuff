"use client";

import { AmountPicker, useAmountInput } from "@/components/food/AmountPicker";
import { FoodPickSheet } from "@/components/food/FoodPickSheet";
import { FoodList } from "@/components/food/FoodRow";
import { FoodSheet } from "@/components/food/FoodSheet";
import { MealChips } from "@/components/food/MealChips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type AiQuota,
  draftProblem,
  useDraftMeal,
} from "@/hooks/query/useAiDraft";
import { describeSource, sourceLabel } from "@/lib/food/labels";
import type { FoodWithAmount } from "@/lib/food/logAgain";
import {
  formatAmount,
  formatNumber,
  macrosFor,
  sumMacros,
} from "@/lib/food/macros";
import { type DraftRow, matchDraft, toLog } from "@/lib/food/mealDraft";
import { MEAL_LABELS } from "@/lib/food/meals";
import type { Amount, Food, Meal } from "@/lib/food/types";
import { XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

const SHOW_REMAINING_AT = 5;

const CONFIDENCE_NOTES = { high: null, medium: "check amount", low: "unsure" };

/** What the user gave: typed text, or a photo. */
export type DraftInput =
  | { kind: "text"; text: string }
  | { kind: "photo"; photo: Blob };

interface MealDraftSheetProps {
  input: DraftInput;
  quota: AiQuota;
  mine: Food[];
  table: Food[];
  /** False while the table loads. Matching waits for it, or every food would come back as "No match". */
  isTableReady: boolean;
  meal: Meal;
  onClose: () => void;
  onAdd: (rows: FoodWithAmount[], meal: Meal) => void;
}

/** Turns text or a photo into a list to check. Nothing is saved until Add, and closing it discards it. */
export function MealDraftSheet({
  input,
  quota,
  mine,
  table,
  isTableReady,
  meal: initialMeal,
  onClose,
  onAdd,
}: MealDraftSheetProps) {
  const { mutate, data: items, isPending: isEstimating, error } = useDraftMeal();
  const matched = useMemo(
    () => (items && isTableReady ? matchDraft(items, mine, table) : null),
    [items, isTableReady, mine, table],
  );
  /** The list once the user has changed something in it. */
  const [edited, setEdited] = useState<DraftRow[] | null>(null);
  const rows = edited ?? matched;
  const isPending = isEstimating || (items !== undefined && !rows);
  const [note, setNote] = useState("");
  const [meal, setMeal] = useState(initialMeal);
  const [openId, setOpenId] = useState<number | null>(null);

  const estimate = () =>
    mutate(input.kind === "photo" ? { ...input, note: note.trim() } : input);

  // Text has nothing left to ask, so it starts by itself.
  // The timer waits out strict mode's extra mount, which would drop the answer and leave the sheet waiting.
  useEffect(() => {
    if (input.kind === "photo") return;
    const timer = setTimeout(() => mutate(input));
    return () => clearTimeout(timer);
  }, [input, mutate]);

  const changeRow = (id: number, changes: Partial<DraftRow>) =>
    setEdited(
      (rows ?? []).map((row) =>
        // What the user set is no longer a guess.
        row.id === id ? { ...row, ...changes, confidence: "high" } : row,
      ),
    );
  const removeRow = (id: number) =>
    setEdited((rows ?? []).filter((row) => row.id !== id));

  const lists = useMemo(() => [mine, table], [mine, table]);
  const open = rows?.find(({ id }) => id === openId);
  if (open) {
    return (
      <DraftItemSheet
        row={open}
        lists={lists}
        onClose={() => setOpenId(null)}
        onChange={(food, amount) => {
          changeRow(open.id, { food, amount });
          setOpenId(null);
        }}
      />
    );
  }

  const isPhoto = input.kind === "photo";
  const toAdd = toLog(rows ?? []);
  const total = sumMacros(
    toAdd.map(({ food, amount }) => macrosFor(food, amount)),
  );

  return (
    <FoodSheet
      title={rows ? "Check the draft" : isPhoto ? "Meal photo" : "Reading that"}
      description={
        rows
          ? "Nothing is saved until you tap Add."
          : isPhoto
            ? "A note about the food makes the estimate better."
            : input.text
      }
      onClose={onClose}
    >
      {isPhoto && <PhotoPreview photo={input.photo} isSmall={rows !== null} />}

      {isPhoto && !rows && !isPending && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            estimate();
          }}
        >
          <Input
            aria-label="Note (optional)"
            placeholder="Adobo, 1 cup rice"
            autoComplete="off"
            enterKeyHint="go"
            maxLength={200}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          {error && <Problem message={draftProblem(error, quota.dailyCap)} />}
          <Button type="submit" className="h-14 w-full text-base">
            {error ? "Try again" : "Estimate"}
          </Button>
        </form>
      )}

      {!isPhoto && error && !isPending && (
        <>
          <Problem
            message={`${draftProblem(error, quota.dailyCap)} Your text is still in the search box.`}
          />
          <div className="flex gap-2">
            <Button variant="outline" className="h-14 flex-1" onClick={onClose}>
              Back to search
            </Button>
            <Button className="h-14 flex-1" onClick={estimate}>
              Try again
            </Button>
          </div>
        </>
      )}

      {isPending && (
        <div aria-busy="true" className="space-y-2">
          <p role="status" className="px-2 text-sm font-medium">
            Working it out. Usually under 10 seconds.
          </p>
          <Skeleton className="h-16 rounded-[28px]" />
          <Skeleton className="h-16 rounded-[28px]" />
          <Skeleton className="h-16 rounded-[28px]" />
        </div>
      )}

      {rows?.length === 0 && (
        <>
          <p className="px-2 font-extrabold">
            {isPhoto
              ? "Couldn't find food in that photo. Try another angle, or search for it."
              : "Couldn't make sense of that. Try amounts and foods, like “150 g rice, 2 eggs”."}
          </p>
          <Button className="h-14" onClick={onClose}>
            Close
          </Button>
        </>
      )}

      {rows && rows.length > 0 && (
        <>
          <FoodList aria-label="Draft" className="shrink-0">
            {rows.map((row) => (
              <DraftItemRow
                key={row.id}
                row={row}
                onOpen={() => flushSync(() => setOpenId(row.id))}
                onRemove={() => removeRow(row.id)}
              />
            ))}
          </FoodList>
          <p
            aria-live="polite"
            className="px-2 font-extrabold tabular-nums"
          >
            {isPhoto && "≈ "}
            {formatNumber(total.kcal)} kcal · {formatNumber(total.proteinG)} g
            protein
          </p>
          {isPhoto && (
            <p className="px-2 text-sm font-medium text-pretty">
              Photo estimates are usually 20 to 35% off, most often low. Fix
              anything that looks wrong.
            </p>
          )}
          <MealChips value={meal} onChange={setMeal} />
          <Button
            className="h-14 shrink-0 text-base"
            disabled={toAdd.length === 0}
            onClick={() => onAdd(toAdd, meal)}
          >
            Add {toAdd.length} to {MEAL_LABELS[meal].toLowerCase()}
          </Button>
        </>
      )}

      {quota.remaining <= SHOW_REMAINING_AT && (
        <p className="px-2 text-sm font-medium">
          {quota.remaining} {quota.remaining === 1 ? "draft" : "drafts"} left
          today
        </p>
      )}
    </FoodSheet>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <p role="alert" className="px-2 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}

function PhotoPreview({ photo, isSmall }: { photo: Blob; isSmall: boolean }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const objectUrl = URL.createObjectURL(photo);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise
    <img
      src={url}
      alt="Your meal"
      className={
        isSmall
          ? "h-24 w-full shrink-0 rounded-[28px] object-cover"
          : "max-h-[40dvh] w-full shrink-0 rounded-[28px] object-cover"
      }
    />
  );
}

function DraftItemRow({
  row: { name, food, amount, confidence },
  onOpen,
  onRemove,
}: {
  row: DraftRow;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const note = CONFIDENCE_NOTES[confidence];
  const details = food
    ? [
        food.source === "estimate"
          ? "No match. AI estimate"
          : `${sourceLabel(food)} for “${name}”`,
        note,
      ]
    : ["No match, not counted. Tap to find it"];

  return (
    <li className="flex min-h-16 border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 leading-tight font-extrabold">
            {food?.name ?? name}
          </span>
          <span className="mt-0.5 block text-xs font-medium text-muted-foreground">
            {details.filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="shrink-0 text-right font-mono text-sm font-semibold tabular-nums">
          <span className="block">{formatAmount(amount)}</span>
          {food && (
            <span className="block text-xs font-medium text-muted-foreground">
              {formatNumber(macrosFor(food, amount).kcal)} kcal
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        aria-label={`Remove ${food?.name ?? name}`}
        className="flex w-12 shrink-0 cursor-pointer items-center justify-center"
        onClick={onRemove}
      >
        <XIcon className="size-5" />
      </button>
    </li>
  );
}

interface DraftItemSheetProps {
  row: DraftRow;
  lists: Food[][];
  onClose: () => void;
  onChange: (food: Food, amount: Amount) => void;
}

/** Fixes one line: its amount, or the food it was matched with. */
function DraftItemSheet({ row, lists, onClose, onChange }: DraftItemSheetProps) {
  const [food, setFood] = useState(row.food);
  const [isSearching, setIsSearching] = useState(row.food === null);
  const [query, setQuery] = useState(row.name);
  const searchRef = useRef<HTMLInputElement>(null);

  if (isSearching || !food) {
    const pick = (picked: FoodWithAmount) =>
      flushSync(() => {
        setFood(picked.food);
        setIsSearching(false);
      });
    return (
      <FoodPickSheet
        title={`Find “${row.name}”`}
        description="Pick the food this should be."
        lists={lists}
        query={query}
        onQueryChange={setQuery}
        searchRef={searchRef}
        verb="Use"
        onOpen={pick}
        onAdd={pick}
        onClose={onClose}
      />
    );
  }
  return (
    <DraftAmountSheet
      key={food.key}
      food={food}
      grams={row.amount.grams}
      initialAmount={food === row.food ? row.amount : undefined}
      onClose={onClose}
      onChange={(amount) => onChange(food, amount)}
      onChangeFood={() => flushSync(() => setIsSearching(true))}
    />
  );
}

function DraftAmountSheet({
  food,
  grams,
  initialAmount,
  onClose,
  onChange,
  onChangeFood,
}: {
  food: Food;
  /** The draft's weight, kept when another food is picked. */
  grams: number | null;
  initialAmount?: Amount;
  onClose: () => void;
  onChange: (amount: Amount) => void;
  onChangeFood: () => void;
}) {
  const input = useAmountInput(
    food,
    initialAmount ??
      (food.perServing || grams === null
        ? { quantity: 1, unitLabel: "serving", grams: null }
        : { quantity: grams, unitLabel: "g", grams }),
  );
  const submit = () => {
    if (input.isReady) onChange(input.amount);
  };
  return (
    <FoodSheet
      title={food.name}
      description={describeSource(food)}
      onClose={onClose}
      initialFocus={input.inputRef}
    >
      <AmountPicker food={food} input={input} onDone={submit} />
      <Button
        className="h-14 text-base"
        disabled={!input.isReady}
        onClick={submit}
      >
        Update
      </Button>
      <Button variant="outline" onClick={onChangeFood}>
        Not this food? Change it
      </Button>
    </FoodSheet>
  );
}
