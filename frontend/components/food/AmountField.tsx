"use client";

import { parseNumber } from "@/lib/food/amounts";
import { MinusIcon, PlusIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";

interface AmountFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Size of one stepper tap at the current value. */
  stepFor: (value: number) => number;
  inputRef: RefObject<HTMLInputElement | null>;
  onDone: () => void;
  /** Shown right of the number: a fixed unit or a unit picker. */
  unit: ReactNode;
}

const stepButton =
  "flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-card transition-transform duration-150 ease-out active:scale-95";

/** Snaps to a multiple of the step, so 173 goes to 175 and then 180. */
function stepped(value: number, step: number, direction: 1 | -1): number {
  const steps = value / step;
  const next =
    direction === 1 ? Math.floor(steps + 1e-9) + 1 : Math.ceil(steps - 1e-9) - 1;
  return Math.max(step, Math.round(next * step * 100) / 100);
}

/** The one big number of an entry sheet, with steppers for a nudge. Typing is the main path. */
export function AmountField({
  label,
  value,
  onChange,
  stepFor,
  inputRef,
  onDone,
  unit,
}: AmountFieldProps) {
  const step = (direction: 1 | -1) => {
    const current = parseNumber(value) ?? 0;
    onChange(String(stepped(current, stepFor(current), direction)));
  };

  return (
    <div className="flex items-center gap-2 rounded-[24px] bg-muted p-2">
      <button
        type="button"
        aria-label={`Less ${label}`}
        className={stepButton}
        onClick={() => step(-1)}
      >
        <MinusIcon className="size-5" />
      </button>
      <input
        ref={inputRef}
        // Not type="number": that drops comma decimals and cannot be selected reliably.
        type="text"
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (event.key === "Enter") onDone();
        }}
        className="w-full min-w-0 bg-transparent text-center font-mono !text-5xl font-semibold tabular-nums outline-none"
      />
      {unit}
      <button
        type="button"
        aria-label={`More ${label}`}
        className={stepButton}
        onClick={() => step(1)}
      >
        <PlusIcon className="size-5" />
      </button>
    </div>
  );
}
