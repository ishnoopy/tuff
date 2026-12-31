import { formatNumber } from "@/lib/food/macros";
import type { Targets } from "@/lib/food/targets";
import { kcalRange } from "@/lib/food/targetState";

interface TargetPanelProps {
  targets?: Targets;
  /** Where the numbers come from. */
  tag: string;
  /** Shown while there are no targets: what is still needed. */
  emptyText: string;
  /** Why the calories differ from the chosen pace. */
  note?: string;
}

/** Daily targets on the dark panel. */
export function TargetPanel({
  targets,
  tag,
  emptyText,
  note,
}: TargetPanelProps) {
  if (!targets) {
    return (
      <div className="flex min-h-36 items-center rounded-[28px] bg-secondary p-5 text-secondary-foreground">
        <p className="font-extrabold text-balance">{emptyText}</p>
      </div>
    );
  }

  const range = kcalRange(targets.kcal);
  return (
    <div
      aria-live="polite"
      className="space-y-2 rounded-[28px] bg-secondary p-5 text-secondary-foreground"
    >
      <p className="flex items-baseline gap-2">
        <span className="font-mono text-5xl leading-none font-semibold text-primary tabular-nums">
          {formatNumber(targets.kcal)}
        </span>
        <span className="text-sm font-extrabold">kcal a day</span>
      </p>
      <p className="text-sm font-extrabold tabular-nums">
        Protein {targets.proteinG} g · Carbs {targets.carbsG} g · Fat{" "}
        {targets.fatG} g
      </p>
      <p className="text-xs font-medium tabular-nums">
        {tag} · in range from {formatNumber(range.from)} to{" "}
        {formatNumber(range.to)} · fiber {targets.fiberG} g
      </p>
      {note && <p className="text-sm font-medium text-pretty">{note}</p>}
    </div>
  );
}
