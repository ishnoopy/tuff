"use client";

import { AmountField } from "@/components/food/AmountField";
import { Chip, ChipRow } from "@/components/food/Chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { amountIn, GRAMS, parseNumber, SERVING } from "@/lib/food/amounts";
import {
  formatAmount,
  formatNumber,
  macrosFor,
  MAX_ENTRY_GRAMS,
  MAX_ENTRY_KCAL,
} from "@/lib/food/macros";
import type { Amount, Food } from "@/lib/food/types";
import { ChevronDownIcon } from "lucide-react";
import { type RefObject, useRef, useState } from "react";

interface AmountLimits {
  grams: number;
  kcal: number;
}

const ENTRY_LIMITS: AmountLimits = {
  grams: MAX_ENTRY_GRAMS,
  kcal: MAX_ENTRY_KCAL,
};

const BATCH_SHARES = [
  ["¼ batch", 1 / 4],
  ["⅓", 1 / 3],
  ["½", 1 / 2],
] as const;

const stepFor = (unit: string) => (value: number) => {
  if (unit !== GRAMS) return 0.5;
  return value < 100 ? 5 : 10;
};

/** Hook for an amount being typed: what it is, what it comes to, and what is wrong with it. */
export function useAmountInput(
  food: Food,
  initialAmount: Amount,
  limits = ENTRY_LIMITS,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(String(initialAmount.quantity));
  const [unit, setUnit] = useState(initialAmount.unitLabel);

  const quantity = parseNumber(text) ?? 0;
  const amount = amountIn(food, quantity, unit);
  const macros = macrosFor(food, amount);

  let problem: string | null = null;
  if ((amount.grams ?? 0) > limits.grams) {
    problem = `At most ${formatNumber(limits.grams)} g at once.`;
  } else if (macros.kcal > limits.kcal) {
    problem = `At most ${formatNumber(limits.kcal)} kcal at once.`;
  }

  const set = (value: number, nextUnit = unit) => {
    setText(String(Math.round(value * 100) / 100));
    setUnit(nextUnit);
    inputRef.current?.focus();
  };

  return {
    inputRef,
    text,
    setText,
    set,
    unit,
    amount,
    macros,
    problem,
    isReady: quantity > 0 && problem === null,
  };
}

interface AmountPickerProps {
  food: Food;
  input: ReturnType<typeof useAmountInput>;
  /** What was logged last time, as its own chip. */
  lastAmount?: Amount;
  onDone: () => void;
}

/** The amount, its unit, one-tap amounts, and what it all comes to. */
export function AmountPicker({
  food,
  input,
  lastAmount,
  onDone,
}: AmountPickerProps) {
  const { text, unit, amount, macros, problem, set } = input;
  const units = food.perServing
    ? []
    : [{ label: GRAMS, grams: 1 }, ...food.servings];
  const changeUnit = (nextUnit: string) =>
    set(nextUnit === GRAMS ? (amount.grams ?? amount.quantity) : 1, nextUnit);

  return (
    <>
      <div className="space-y-1.5">
        <AmountField
          label={`Amount in ${unit === GRAMS ? "grams" : unit}`}
          value={text}
          onChange={input.setText}
          stepFor={stepFor(unit)}
          inputRef={input.inputRef as RefObject<HTMLInputElement | null>}
          onDone={onDone}
          unit={
            units.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-11 max-w-28 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-card px-3 text-sm font-extrabold"
                    aria-label={`Unit: ${unit}`}
                  >
                    <span className="truncate">{unit}</span>
                    <ChevronDownIcon className="size-4 shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {units.map(({ label, grams }) => (
                    <DropdownMenuItem
                      key={label}
                      className="min-h-11"
                      onSelect={() => changeUnit(label)}
                    >
                      {label === GRAMS
                        ? "grams"
                        : `${label} · ${formatNumber(grams)} g`}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <span className="px-2 text-sm font-extrabold">
                {food.perServing ? SERVING : GRAMS}
              </span>
            )
          }
        />
        <p
          aria-live="polite"
          className={
            problem
              ? "px-2 text-sm font-medium text-destructive"
              : "px-2 text-sm font-medium text-muted-foreground"
          }
        >
          {problem ??
            (unit !== GRAMS && amount.grams !== null
              ? `= ${formatNumber(amount.grams)} g`
              : " ")}
        </p>
      </div>

      <ChipRow>
        {lastAmount && (
          <Chip onClick={() => set(lastAmount.quantity, lastAmount.unitLabel)}>
            Last {formatAmount(lastAmount)}
          </Chip>
        )}
        {food.servings.map(({ label, grams }) => (
          <Chip key={label} onClick={() => set(1, label)}>
            1 {label} · {formatNumber(grams)} g
          </Chip>
        ))}
        {food.batch ? (
          <BatchChips grams={food.batch.grams} onPick={(g) => set(g, GRAMS)} />
        ) : (
          <>
            {!food.perServing && (
              <Chip onClick={() => set(100, GRAMS)}>100 g</Chip>
            )}
            <Chip aria-label="Half" onClick={() => set(amount.quantity / 2)}>
              ½
            </Chip>
            <Chip aria-label="Double" onClick={() => set(amount.quantity * 2)}>
              2×
            </Chip>
          </>
        )}
      </ChipRow>

      <dl className="flex items-baseline gap-4 px-2 font-mono text-sm font-medium tabular-nums">
        <div className="flex items-baseline gap-1">
          <dd className="text-2xl font-semibold">
            {formatNumber(macros.kcal)}
          </dd>
          <dt className="font-sans font-extrabold">kcal</dt>
        </div>
        <MacroValue short="P" name="Protein" grams={macros.proteinG} />
        <MacroValue short="C" name="Carbs" grams={macros.carbsG} />
        <MacroValue short="F" name="Fat" grams={macros.fatG} />
      </dl>
    </>
  );
}

function BatchChips({
  grams,
  onPick,
}: {
  grams: number;
  onPick: (grams: number) => void;
}) {
  return BATCH_SHARES.map(([label, share]) => {
    const portion = Math.round(grams * share);
    return (
      <Chip key={label} onClick={() => onPick(portion)}>
        {label} · {formatNumber(portion)} g
      </Chip>
    );
  });
}

function MacroValue({
  short,
  name,
  grams,
}: {
  short: string;
  name: string;
  grams: number;
}) {
  return (
    <div className="flex items-baseline gap-1">
      <dt className="font-sans font-extrabold">
        <abbr title={name} aria-label={name} className="no-underline">
          {short}
        </abbr>
      </dt>
      <dd>{formatNumber(grams)}</dd>
    </div>
  );
}
