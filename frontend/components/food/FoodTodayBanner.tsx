"use client";

import { targetOn, useNutritionSetup } from "@/hooks/query/useNutritionSetup";
import { useFoodLogs } from "@/hooks/query/useFoodLog";
import { useNow } from "@/hooks/useNow";
import { formatNumber, sumMacros } from "@/lib/food/macros";
import {
  kcalState,
  proteinState,
  type TargetState,
} from "@/lib/food/targetState";
import { ChevronRightIcon, UtensilsIcon } from "lucide-react";
import Link from "next/link";

const describe = ({ left, state }: TargetState, unit: string, name: string) =>
  state === "inRange"
    ? `${name} in range`
    : `${formatNumber(Math.abs(left))} ${unit} ${left < 0 ? "over" : "left"}`;

/** Today's food in one line on the dashboard. Waits for the device's date, so it renders after mount. */
export function FoodTodayBanner() {
  const now = useNow();
  return now && <TodayBanner today={now.today} />;
}

function TodayBanner({ today }: { today: string }) {
  const { entries, isPending } = useFoodLogs(today);
  const { data: setup } = useNutritionSetup();
  const eaten = entries.filter(({ localDate }) => localDate === today);
  const totals = sumMacros(eaten);
  const target = targetOn(setup?.targets, today);

  let summary = "Nothing logged yet";
  if (isPending) {
    summary = "Loading…";
  } else if (target) {
    summary = [
      describe(kcalState(totals.kcal, target.kcal), "kcal", "Calories"),
      describe(proteinState(totals.proteinG, target.proteinG), "g protein", "Protein"),
    ].join(" · ");
  } else if (eaten.length > 0) {
    summary = `${formatNumber(totals.kcal)} kcal · ${formatNumber(totals.proteinG)} g protein`;
  }

  return (
    <Link
      href="/food"
      className="flex min-h-16 items-center gap-3 rounded-[28px] bg-secondary px-5 py-3 text-secondary-foreground transition-transform duration-150 ease-out active:scale-[0.98]"
    >
      <UtensilsIcon className="size-6 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-black">Food today</span>
        <span className="block text-sm font-medium tabular-nums">{summary}</span>
      </span>
      <ChevronRightIcon className="size-5 shrink-0" aria-hidden="true" />
    </Link>
  );
}
