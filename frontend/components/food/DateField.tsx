"use client";

import { useNow } from "@/hooks/useNow";
import { addDays, dayTitle, isLocalDate } from "@/lib/food/dates";
import { cn } from "@/lib/utils";
import { CalendarIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Prep meals can be logged up to a week early. */
export const MAX_DAYS_AHEAD = 7;

interface DateFieldProps {
  value: string;
  onChange: (localDate: string) => void;
  /** Last day that can be picked; a week ahead when left out. */
  latest?: string;
  className?: string;
  /** What the picker is laid over; a pill with the date when left out. */
  children?: ReactNode;
}

/** Opens the phone's own date picker from anything laid under it. */
export function DateField({
  value,
  onChange,
  latest,
  className,
  children,
}: DateFieldProps) {
  const today = useNow()?.today ?? value;

  return (
    <label
      className={cn(
        "relative inline-flex w-fit cursor-pointer items-center rounded-2xl focus-within:ring-[3px] focus-within:ring-ring/50",
        className,
      )}
    >
      {children ?? (
        <span className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-extrabold">
          <CalendarIcon className="size-4" />
          {dayTitle(value, today)}
        </span>
      )}
      <input
        type="date"
        aria-label="Date"
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={value}
        max={latest ?? addDays(today, MAX_DAYS_AHEAD)}
        // Desktop browsers open the picker only from its icon, which is invisible here.
        onClick={(event) => event.currentTarget.showPicker?.()}
        onChange={(event) => {
          // Empty when the picker's Clear is used, or while a year is half typed.
          if (isLocalDate(event.target.value)) onChange(event.target.value);
        }}
      />
    </label>
  );
}
