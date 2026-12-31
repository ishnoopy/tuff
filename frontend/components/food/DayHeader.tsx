"use client";

import { DateField, MAX_DAYS_AHEAD } from "@/components/food/DateField";
import { Button } from "@/components/ui/button";
import { addDays, dayTitle, daysBetween } from "@/lib/food/dates";
import { format, parseISO } from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";

interface DayHeaderProps {
  localDate: string;
  today: string;
  onChange: (localDate: string) => void;
  /** Shown on today only; other days need the room for the way back. */
  action?: ReactNode;
}

/** The day being shown, with a step either side and the date picker behind the title. */
export function DayHeader({
  localDate,
  today,
  onChange,
  action,
}: DayHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous day"
          onClick={() => onChange(addDays(localDate, -1))}
        >
          <ChevronLeftIcon className="size-6" />
        </Button>
        <DateField value={localDate} onChange={onChange}>
          <span className="block px-1">
            <h1 className="text-3xl leading-none font-black text-balance">
              {dayTitle(localDate, today)}
            </h1>
            <span className="mt-1 block text-sm whitespace-nowrap font-medium text-muted-foreground">
              {format(parseISO(localDate), "EEE, MMM d")}
            </span>
          </span>
        </DateField>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next day"
          disabled={daysBetween(today, localDate) >= MAX_DAYS_AHEAD}
          onClick={() => onChange(addDays(localDate, 1))}
        >
          <ChevronRightIcon className="size-6" />
        </Button>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {localDate === today ? (
          action
        ) : (
          <Button onClick={() => onChange(today)}>Today</Button>
        )}
      </div>
    </header>
  );
}
