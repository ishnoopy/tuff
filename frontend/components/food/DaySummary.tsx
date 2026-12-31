import { Progress } from "@/components/ui/progress";
import { formatNumber } from "@/lib/food/macros";
import type { Targets } from "@/lib/food/targets";
import {
  kcalState,
  proteinState,
  type TargetState,
} from "@/lib/food/targetState";
import type { Macros } from "@/lib/food/types";
import { CheckIcon } from "lucide-react";

interface DaySummaryProps {
  totals: Macros;
  /** True when some entry does not know its fiber, so the sum is a minimum. */
  isFiberPartial: boolean;
  /** Without one the day shows only what was eaten. */
  target?: Targets;
}

/** Calories and protein side by side, as what is left when there is a target. The rest on one line. */
export function DaySummary({
  totals,
  isFiberPartial,
  target,
}: DaySummaryProps) {
  const fiber =
    totals.fiberG !== null &&
    `Fiber ${isFiberPartial ? "at least " : ""}${formatNumber(totals.fiberG)}`;

  return (
    <section aria-label="Day totals" className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Banner
          eaten={totals.kcal}
          unit="kcal"
          label="eaten"
          target={target?.kcal}
          stateOf={kcalState}
        />
        <Banner
          eaten={totals.proteinG}
          unit="g"
          label="protein eaten"
          leftLabel="protein left"
          target={target?.proteinG}
          stateOf={proteinState}
        />
      </div>
      <p className="px-2 text-sm font-medium text-muted-foreground tabular-nums">
        {target
          ? [
              `Carbs ${formatNumber(totals.carbsG)} of ${target.carbsG} g`,
              `Fat ${formatNumber(totals.fatG)} of ${target.fatG} g`,
              fiber && `${fiber} of ${target.fiberG} g`,
            ]
              .filter(Boolean)
              .join(" · ")
          : [
              `Carbs ${formatNumber(totals.carbsG)} g`,
              `Fat ${formatNumber(totals.fatG)} g`,
              fiber && `${fiber} g`,
            ]
              .filter(Boolean)
              .join(" · ")}
      </p>
    </section>
  );
}

interface BannerProps {
  eaten: number;
  unit: string;
  label: string;
  leftLabel?: string;
  target?: number;
  stateOf: (eaten: number, target: number) => TargetState;
}

function Banner({
  eaten,
  unit,
  label,
  leftLabel = "left",
  target,
  stateOf,
}: BannerProps) {
  const progress = target ? stateOf(eaten, target) : null;
  const isPast = progress !== null && progress.left < 0;

  return (
    <div className="rounded-[28px] bg-secondary p-4 text-secondary-foreground">
      <p className="flex items-baseline gap-1.5">
        <span className="font-mono text-4xl leading-none font-semibold text-primary tabular-nums">
          {formatNumber(Math.round(progress ? Math.abs(progress.left) : eaten))}
        </span>
        <span className="text-sm font-extrabold">{unit}</span>
      </p>
      <p className="mt-2 flex items-center gap-1 text-sm font-extrabold">
        {progress?.state === "inRange" && (
          <CheckIcon className="size-4 text-primary" aria-hidden="true" />
        )}
        {progress
          ? `${progress.state === "inRange" ? "In range · " : ""}${isPast ? "over" : leftLabel}`
          : label}
      </p>
      {target && (
        <>
          <Progress
            aria-hidden="true"
            value={Math.min(100, (eaten / target) * 100)}
            className="mt-3 h-1.5 bg-secondary-foreground/20 *:data-[slot=progress-indicator]:bg-primary"
          />
          <p className="mt-1.5 text-xs font-medium tabular-nums">
            {formatNumber(Math.round(eaten))} of {formatNumber(target)}
          </p>
        </>
      )}
    </div>
  );
}
