"use client";

import { DayHeader } from "@/components/food/DayHeader";
import { DaySummary } from "@/components/food/DaySummary";
import {
  DayLogSkeleton,
  DaySummarySkeleton,
} from "@/components/food/FoodDaySkeleton";
import { FoodMenu } from "@/components/food/FoodMenu";
import { FoodSearchField } from "@/components/food/FoodSearchField";
import { HomeCards } from "@/components/food/HomeCards";
import { LogAgain } from "@/components/food/LogAgain";
import { type DraftInput, MealDraftSheet } from "@/components/food/MealDraftSheet";
import { MealPicker } from "@/components/food/MealPicker";
import { MealSection } from "@/components/food/MealSection";
import { PhotoButton } from "@/components/food/PhotoButton";
import {
  QuantitySheet,
  type QuantityResult,
} from "@/components/food/QuantitySheet";
import {
  QuickAddSheet,
  type QuickAddResult,
} from "@/components/food/QuickAddSheet";
import { SearchResults } from "@/components/food/SearchResults";
import { WeighInSheet } from "@/components/food/WeighInSheet";
import { Button } from "@/components/ui/button";
import { capMessage, useAiQuota } from "@/hooks/query/useAiDraft";
import { useCheckIn } from "@/hooks/query/useCheckIn";
import { useFoodLogs } from "@/hooks/query/useFoodLog";
import { targetOn, useNutritionSetup } from "@/hooks/query/useNutritionSetup";
import { useWeights } from "@/hooks/query/useWeights";
import { useFoods } from "@/hooks/useFoods";
import { type LogTarget, useFoodLogging } from "@/hooks/useFoodLogging";
import { useUser } from "@/app/providers";
import { amountIn, firstAmount, SERVING } from "@/lib/food/amounts";
import { addDays, isLocalDate, localDateOf } from "@/lib/food/dates";
import {
  foodFromEntry,
  type FoodWithAmount,
  rankLogAgain,
} from "@/lib/food/logAgain";
import { formatNumber, sumMacros } from "@/lib/food/macros";
import { quickFood } from "@/lib/food/quickFood";
import { mealEntries, missingMealYesterday, pickMeal } from "@/lib/food/meals";
import {
  clearSearchHandoff,
  leaveForSearch,
  readSearchHandoff,
} from "@/lib/food/searchHandoff";
import {
  type DayEntry,
  type Food,
  type FoodLog,
  type Meal,
  MEALS,
} from "@/lib/food/types";
import { cn } from "@/lib/utils";
import { uniqBy } from "lodash";
import { CameraIcon, CloudOffIcon, ScaleIcon, ZapIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

type OpenSheet =
  | { type: "amount"; row: FoodWithAmount; isLastAmount: boolean }
  | { type: "quick"; name: string }
  | { type: "edit"; entry: DayEntry }
  | { type: "draft"; input: DraftInput }
  | { type: "weighIn" };

/** Changes the address without a page load. Next reads it back through `useSearchParams`. */
function setUrl(params: { d?: string | null; add?: string | null }, push: boolean) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (push) window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

/** The Food tab: one day's log, one-tap repeats, and search as a mode of the same page. */
export function FoodDay({ now, today }: { now: Date; today: string }) {
  const params = useSearchParams();
  const dateParam = params.get("d");
  const localDate = dateParam && isLocalDate(dateParam) ? dateParam : today;
  const isSearching = params.get("add") === "1";

  const searchRef = useRef<HTMLInputElement>(null);
  const openedSearch = useRef(false);
  const [query, setQuery] = useState("");
  const [chosenMeal, setChosenMeal] = useState<Meal | null>(
    () => readSearchHandoff().meal ?? null,
  );
  /** Added during this visit to search, newest last. */
  const [added, setAdded] = useState<FoodLog[]>([]);
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  /** New for each sheet, or one still sliding away would be reused for the next. */
  const [sheetKey, setSheetKey] = useState(0);

  const logs = useFoodLogs(localDate);
  const { table, mine, byKey } = useFoods();
  const { data: setup } = useNutritionSetup();
  const weights = useWeights();
  const { data: checkIn } = useCheckIn(today, setup?.isSetUp);
  const { user } = useUser();
  const quota = useAiQuota();
  const {
    logFood,
    showAdded,
    logFoods,
    showAllAdded,
    undoCreate,
    copyEntries,
    changeEntry,
    deleteEntry,
    answerDay,
    retryEntry,
    discardEntry,
  } = useFoodLogging();

  const { entries } = logs;
  const meal = chosenMeal ?? pickMeal(entries, localDate, now);
  const dayEntries = entries.filter((entry) => entry.localDate === localDate);
  const recent = useMemo(
    () => rankLogAgain(entries, meal, today, byKey),
    [entries, meal, today, byKey],
  );
  const previousMeal = dayEntries.some((entry) => entry.meal === meal)
    ? []
    : mealEntries(entries, addDays(localDate, -1), meal);
  const missingMeal =
    localDate === today
      ? missingMealYesterday(entries, logs.answers, today)
      : null;

  /** Where a tap logs to. Reads the clock again: the screen may have been open since yesterday. */
  const currentTarget = (): LogTarget => {
    const date = dateParam ? localDate : localDateOf(new Date());
    return {
      localDate: date,
      meal: chosenMeal ?? pickMeal(entries, date, new Date()),
    };
  };

  const startSearch = (forMeal: Meal | null, date?: string) => {
    if (forMeal) setChosenMeal(forMeal);
    // Focusing the field below calls this again, before `isSearching` has changed.
    if (isSearching || openedSearch.current) return;
    openedSearch.current = true;
    setAdded([]);
    setUrl({ add: "1", ...(date && { d: date }) }, true);
    window.scrollTo(0, 0);
    // In the same tap, or iPhones do not raise the keyboard.
    searchRef.current?.focus();
  };

  const leaveSearch = () => {
    searchRef.current?.blur();
    // Back, so the search does not stay behind in the history. A reload has no such step.
    if (openedSearch.current) window.history.back();
    else setUrl({ add: null }, false);
  };

  // Runs for Done and for the phone's own back gesture alike.
  useEffect(() => {
    if (isSearching) return;
    openedSearch.current = false;
    setQuery("");
    setChosenMeal(null);
  }, [isSearching]);

  const changeDay = (date: string) => {
    setChosenMeal(null);
    setUrl({ d: date === today ? null : date }, false);
  };

  // Drawn before the tap ends, so the sheet can focus its field while the keyboard may still open.
  const openSheet = (next: OpenSheet) => {
    // A message from the last add would cover the sheet's title.
    toast.dismiss();
    flushSync(() => {
      setSheetKey((key) => key + 1);
      setSheet(next);
    });
  };

  const afterAdd = (...entries: FoodLog[]) => {
    setSheet(null);
    if (!isSearching) {
      if (entries.length === 1) showAdded(entries[0]);
      else showAllAdded(entries, entries[0].meal);
      return;
    }
    // No toast in search: it would sit on top of the field being typed in.
    setQuery("");
    setAdded((earlier) => [...earlier, ...entries]);
    searchRef.current?.focus();
  };

  const undoLastAdded = () => {
    undoCreate(added.slice(-1));
    setAdded(added.slice(0, -1));
    searchRef.current?.focus();
  };

  const addRow = ({ food, amount }: FoodWithAmount) =>
    afterAdd(logFood(food, amount, currentTarget()));

  const submitAmount = (food: Food, { amount, meal, localDate }: QuantityResult) =>
    afterAdd(logFood(food, amount, { meal, localDate }));

  const submitQuickAdd = (result: QuickAddResult) => {
    const food = quickFood(result.name, result.macros);
    afterAdd(logFood(food, amountIn(food, 1, SERVING), result));
  };

  const draftText = (text: string) => {
    if (quota?.remaining === 0) toast(capMessage(quota.dailyCap));
    else openSheet({ type: "draft", input: { kind: "text", text } });
  };

  const removeEntry = (entry: DayEntry) => {
    setSheet(null);
    deleteEntry(entry);
  };

  const target = { localDate, meal };
  const weightToday = weights.weightOn(today);

  // Back from the new food form: carry on by asking how much of it.
  useEffect(() => {
    const { foodKey } = readSearchHandoff();
    const food = foodKey && byKey.get(foodKey);
    if (food) {
      setQuery("");
      setSheet({
        type: "amount",
        row: { food, amount: firstAmount(food) },
        isLastAmount: false,
      });
    }
    if (food || !foodKey) clearSearchHandoff();
  }, [byKey]);

  return (
    <div className="min-h-screen pb-28">
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        {!isSearching && (
          <>
            <DayHeader
              localDate={localDate}
              today={today}
              onChange={changeDay}
              action={
                <>
                  <Button
                    variant="outline"
                    className="gap-1.5 px-3"
                    aria-label={
                      weightToday
                        ? `Weigh-in today: ${weightToday} kg`
                        : undefined
                    }
                    onClick={() => openSheet({ type: "weighIn" })}
                  >
                    <ScaleIcon />
                    {weightToday ? (
                      <span className="font-mono tabular-nums">
                        {weightToday.toFixed(1)}
                      </span>
                    ) : (
                      "Weigh in"
                    )}
                  </Button>
                  <FoodMenu />
                </>
              }
            />
            {logs.waitingCount > 0 && (
              <p
                role="status"
                className="flex w-fit items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs font-extrabold"
              >
                <CloudOffIcon className="size-4" aria-hidden="true" />
                {logs.waitingCount} waiting to sync
              </p>
            )}
            {localDate === today && (
              <HomeCards
                today={today}
                checkIn={checkIn}
                setup={setup}
                trend={weights.trend}
                missingMeal={missingMeal}
                onAddMissingMeal={() =>
                  missingMeal && startSearch(missingMeal, addDays(today, -1))
                }
                onYesterdayComplete={() =>
                  answerDay({ localDate: addDays(today, -1), isComplete: true })
                }
              />
            )}
            {logs.isPending ? (
              <DaySummarySkeleton />
            ) : (
              <DaySummary
                totals={sumMacros(dayEntries)}
                target={targetOn(setup?.targets, localDate)}
                isFiberPartial={dayEntries.some(({ fiberG }) => fiberG === null)}
              />
            )}
          </>
        )}

        <div
          className={cn(
            isSearching &&
              "sticky top-0 z-20 -mx-4 bg-background px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1",
          )}
        >
          <FoodSearchField
            ref={searchRef}
            value={query}
            onChange={setQuery}
            onFocus={() => startSearch(null)}
            onDone={isSearching ? leaveSearch : undefined}
            action={
              quota?.isAvailable && (
                <PhotoButton
                  quota={quota}
                  variant="outline"
                  size="icon"
                  className="size-12"
                  aria-label="Log a photo"
                  onPhoto={(photo) =>
                    openSheet({ type: "draft", input: { kind: "photo", photo } })
                  }
                >
                  <CameraIcon className="size-5" />
                </PhotoButton>
              )
            }
          />
          {isSearching && (
            <div className="flex items-center justify-between gap-2 px-2">
              <MealPicker
                prefix="Add to"
                {...target}
                today={today}
                onChange={setChosenMeal}
                className="text-sm"
              />
              <div className="flex items-center">
                <p role="status" className="text-sm font-medium tabular-nums">
                  {added.length > 0 &&
                    `${added.length} added · ${formatNumber(sumMacros(added).kcal)} kcal`}
                </p>
                {added.length > 0 && (
                  <button
                    type="button"
                    aria-label={`Undo adding ${added[added.length - 1].name}`}
                    className="flex h-11 cursor-pointer items-center pl-3 text-sm font-extrabold underline underline-offset-4"
                    onClick={undoLastAdded}
                  >
                    Undo
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {isSearching ? (
          <SearchResults
            query={query}
            recent={recent}
            mine={mine}
            table={table}
            onLeave={() => leaveForSearch({ meal })}
            onOpen={(row) =>
              openSheet({ type: "amount", row, isLastAmount: false })
            }
            onAdd={addRow}
            onQuickAdd={(name) => openSheet({ type: "quick", name })}
            onDraft={quota?.isAvailable ? draftText : undefined}
          />
        ) : logs.isPending ? (
          <DayLogSkeleton />
        ) : (
          <>
            {logs.isError && (
              <div className="flex items-center justify-between gap-2 px-2">
                <p className="text-sm font-medium">
                  Couldn&apos;t refresh. Showing what&apos;s saved on this
                  phone.
                </p>
                <Button variant="outline" onClick={() => void logs.refetch()}>
                  Retry
                </Button>
              </div>
            )}
            <section aria-label="Log again" className="space-y-1">
              <div className="flex items-center justify-between gap-2 pl-2">
                <MealPicker
                  prefix="Log again to"
                  {...target}
                  today={today}
                  onChange={setChosenMeal}
                  className="text-lg leading-tight"
                />
                <Button
                  variant="outline"
                  onClick={() => openSheet({ type: "quick", name: "" })}
                >
                  <ZapIcon />
                  Quick add
                </Button>
              </div>
              <LogAgain
                rows={recent}
                previousMeal={previousMeal}
                {...target}
                today={today}
                onOpen={(row) =>
                  openSheet({ type: "amount", row, isLastAmount: true })
                }
                onAdd={addRow}
                onCopyMeal={() => copyEntries(previousMeal, currentTarget())}
                onShowMore={() => startSearch(null)}
              />
            </section>
            {MEALS.map((section) => (
              <MealSection
                key={section}
                meal={section}
                entries={mealEntries(dayEntries, localDate, section)}
                onAdd={() => startSearch(section)}
                onOpen={(entry) => openSheet({ type: "edit", entry })}
                onRetry={({ clientId }) => retryEntry(clientId)}
                onDiscard={({ clientId }) => discardEntry(clientId)}
              />
            ))}
          </>
        )}
      </div>

      {sheet?.type === "amount" && (
        <QuantitySheet
          key={sheetKey}
          food={sheet.row.food}
          initialAmount={sheet.row.amount}
          isLastAmount={sheet.isLastAmount}
          editHref={
            mine.some(({ key }) => key === sheet.row.food.key)
              ? `/food/${sheet.row.food.itemType}s/${sheet.row.food.id}`
              : undefined
          }
          {...currentTarget()}
          onClose={() => setSheet(null)}
          onSubmit={(result) => submitAmount(sheet.row.food, result)}
        />
      )}
      {sheet?.type === "quick" && (
        <QuickAddSheet
          key={sheetKey}
          initial={{ name: sheet.name }}
          {...currentTarget()}
          onClose={() => setSheet(null)}
          onSubmit={submitQuickAdd}
        />
      )}
      {sheet?.type === "draft" && quota && (
        <MealDraftSheet
          key={sheetKey}
          input={sheet.input}
          quota={quota}
          mine={mine}
          table={table.foods}
          isTableReady={!table.isPending}
          meal={meal}
          onClose={() => setSheet(null)}
          onAdd={(rows, chosen) =>
            afterAdd(...logFoods(rows, { ...currentTarget(), meal: chosen }))
          }
        />
      )}
      {sheet?.type === "weighIn" && (
        <WeighInSheet
          key={sheetKey}
          today={localDateOf(new Date())}
          profileWeight={user?.weight}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === "edit" && (
        <EditEntrySheet
          key={sheetKey}
          entry={sheet.entry}
          knownFood={byKey.get(`food:${sheet.entry.foodId}`)}
          onClose={() => setSheet(null)}
          onChange={(changes) => {
            setSheet(null);
            changeEntry(sheet.entry, changes);
          }}
          onDelete={() => removeEntry(sheet.entry)}
        />
      )}
    </div>
  );
}

interface EditEntrySheetProps {
  entry: DayEntry;
  /** The food as it is now, for its serving sizes. Its values are not used: an entry keeps what was logged. */
  knownFood?: Food;
  onClose: () => void;
  onChange: (changes: Parameters<
    ReturnType<typeof useFoodLogging>["changeEntry"]
  >[1]) => void;
  onDelete: () => void;
}

function EditEntrySheet({
  entry,
  knownFood,
  onClose,
  onChange,
  onDelete,
}: EditEntrySheetProps) {
  if (entry.itemType === "quick") {
    return (
      <QuickAddSheet
        initial={{ name: entry.name, macros: entry }}
        meal={entry.meal}
        localDate={entry.localDate}
        onClose={onClose}
        onDelete={onDelete}
        onSubmit={({ name, macros, meal, localDate }) =>
          onChange({ name, perServing: macros, quantity: 1, meal, localDate })
        }
      />
    );
  }

  const logged = foodFromEntry(entry);
  const food: Food = {
    ...logged,
    source: knownFood?.source ?? logged.source,
    servings: uniqBy(
      [...logged.servings, ...(knownFood?.servings ?? [])],
      "label",
    ),
  };
  return (
    <QuantitySheet
      food={food}
      initialAmount={entry}
      meal={entry.meal}
      localDate={entry.localDate}
      onClose={onClose}
      onDelete={onDelete}
      onSubmit={({ amount, meal, localDate }) =>
        onChange({ ...amount, meal, localDate })
      }
    />
  );
}
