"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { type CheckIn, useSaveCheckIn } from "@/hooks/query/useCheckIn";
import { useNutritionSetup } from "@/hooks/query/useNutritionSetup";
import { useFoodLogging } from "@/hooks/useFoodLogging";
import {
  describeEstimate,
  describeEvidence,
  describeWeek,
} from "@/lib/food/checkIn";
import { addDays } from "@/lib/food/dates";
import { formatNumber } from "@/lib/food/macros";
import { calorieFloor, type Targets } from "@/lib/food/targets";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { ArrowRightIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const TARGET_ROWS: [key: keyof Targets, label: string, unit: string][] = [
  ["kcal", "Calories", ""],
  ["proteinG", "Protein", " g"],
  ["carbsG", "Carbs", " g"],
  ["fatG", "Fat", " g"],
];

const monthDay = (localDate: string) => format(parseISO(localDate), "MMM d");

/** Last week's numbers, and the one decision they lead to. Nothing changes until a button is tapped. */
export function CheckInReview({
  checkIn,
  today,
}: {
  checkIn: CheckIn;
  today: string;
}) {
  const { data: setup } = useNutritionSetup();
  const { answerDay } = useFoodLogging();
  const save = useSaveCheckIn(today);
  /** Answered here, and maybe still on the way to the server. */
  const [answered, setAnswered] = useState<string[]>([]);

  const { weekStart, lastWeek, daysToReview, estimate, isRecorded, isManual } =
    checkIn;
  const { currentTargets, newTargets } = checkIn;
  const { title, body } = describeWeek(checkIn);
  const unanswered = daysToReview.filter(
    ({ localDate }) => !answered.includes(localDate),
  );
  const floor = calorieFloor(setup?.prefill.sexForFormula ?? "none");

  const answer = (localDate: string, isComplete: boolean) => {
    answerDay({ localDate, isComplete });
    setAnswered([...answered, localDate]);
  };

  const finish = (useNewTargets: boolean) =>
    save.mutate(useNewTargets, {
      onSuccess: () =>
        toast.success(
          useNewTargets ? "Targets updated." : "Check-in done. Targets kept.",
        ),
      onError: () => {
        if (!navigator.onLine) {
          toast.error(
            "Check-in needs a connection. Your targets are unchanged.",
          );
        }
      },
    });

  return (
    <div className="space-y-4">
      <section className="space-y-1 rounded-[28px] bg-chart-3 p-5 text-accent-foreground">
        <p className="text-sm font-extrabold">
          {monthDay(addDays(weekStart, -7))} to{" "}
          {monthDay(addDays(weekStart, -1))}
        </p>
        <h2 className="text-2xl leading-tight font-black text-balance">
          {title}
        </h2>
        <p className="text-sm font-medium text-pretty tabular-nums">{body}</p>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Metric value={lastWeek.kcal} label="kcal eaten a day" />
        <Metric value={estimate.kcal} label="kcal burned a day, estimated" />
      </div>
      <div className="space-y-1 px-2 text-sm font-medium text-pretty tabular-nums">
        <p>
          From {describeEvidence(lastWeek)}.
          {lastWeek.proteinG !== null &&
            ` Protein averaged ${lastWeek.proteinG} g a day.`}
        </p>
        <p>{describeEstimate(checkIn)}</p>
        {lastWeek.kcal !== null && lastWeek.kcal < floor && (
          <p>
            Your logged average is under {formatNumber(floor)} kcal. If
            that&apos;s everything, it&apos;s too little to train on. If some
            food went unlogged, mark those days as not fully logged.
          </p>
        )}
      </div>

      {!isRecorded && unanswered.length > 0 && (
        <section
          aria-labelledby="days-to-review"
          className="rounded-[28px] border border-border bg-card p-4"
        >
          <h2 id="days-to-review" className="font-black">
            Is this everything you ate?
          </h2>
          <ul>
            {unanswered.map(({ localDate, kcal }) => (
              <li
                key={localDate}
                className="grid grid-cols-2 gap-2 border-t border-border py-3 first:border-t-0 first:pt-1 last:pb-0"
              >
                <p className="col-span-2 text-sm font-medium tabular-nums">
                  {format(parseISO(localDate), "EEEE")}: {formatNumber(kcal)}{" "}
                  kcal
                </p>
                <Button
                  variant="outline"
                  onClick={() => answer(localDate, true)}
                >
                  That&apos;s all
                </Button>
                <Button
                  variant="outline"
                  onClick={() => answer(localDate, false)}
                >
                  I missed some
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {newTargets ? (
        <section
          aria-labelledby="new-targets"
          className="rounded-[28px] border border-border bg-card p-4"
        >
          <h2 id="new-targets" className="font-black">
            {isManual ? "Calculated targets" : "New targets"}
          </h2>
          {isManual && (
            <p className="mt-1 text-sm font-medium text-pretty">
              You set your own numbers, so nothing changes unless you switch.
            </p>
          )}
          <dl className="mt-2">
            {TARGET_ROWS.map(([key, label, unit]) => {
              const isSame = currentTargets[key] === newTargets[key];
              return (
                <div
                  key={key}
                  className={cn(
                    "flex items-center gap-3 border-t border-border py-2.5 first:border-t-0",
                    isSame && "text-muted-foreground",
                  )}
                >
                  <dt className="flex-1 font-extrabold">{label}</dt>
                  <dd className="flex items-center gap-2 font-mono tabular-nums">
                    {isSame ? (
                      <span>
                        {formatNumber(newTargets[key])}
                        {unit}
                      </span>
                    ) : (
                      <>
                        <span className="text-muted-foreground">
                          {formatNumber(currentTargets[key])}
                        </span>
                        <ArrowRightIcon className="size-4" aria-label="to" />
                        <span className="font-semibold">
                          {formatNumber(newTargets[key])}
                          {unit}
                        </span>
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ) : (
        <p className="px-2 font-extrabold text-balance">
          {isRecorded
            ? `Done for this week. The next one is on ${monthDay(addDays(weekStart, 7))}.`
            : isManual
              ? `You set your own numbers: ${formatNumber(currentTargets.kcal)} kcal.`
              : `No change this week. You stay at ${formatNumber(currentTargets.kcal)} kcal.`}
        </p>
      )}

      {!isRecorded &&
        (newTargets ? (
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-14 flex-1 text-base"
              disabled={save.isPending}
              onClick={() => finish(false)}
            >
              Keep current
            </Button>
            <Button
              className="h-14 flex-1 text-base"
              disabled={save.isPending}
              onClick={() => finish(true)}
            >
              {isManual ? "Switch to these" : "Use new targets"}
            </Button>
          </div>
        ) : (
          <Button
            className="h-14 w-full text-base"
            disabled={save.isPending}
            onClick={() => finish(false)}
          >
            Done
          </Button>
        ))}

      <Accordion type="single" collapsible>
        <AccordionItem value="how">
          <AccordionTrigger className="px-2 font-black">
            How we work this out
          </AccordionTrigger>
          <AccordionContent className="space-y-2 px-2 text-pretty">
            <p>
              What you ate, plus the energy in the weight you lost, is what you
              burned. A kilo is about 7,700 kcal. We compare up to three weeks
              of full days with your weight trend.
            </p>
            <p>
              The estimate moves part of the way each week, at most 150 kcal, so
              one odd week can&apos;t throw it off. Your targets only change when
              the difference is 50 kcal or more.
            </p>
            <p>
              Days with food missing are left out. They never count as eating
              little.
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

function Metric({ value, label }: { value: number | null; label: string }) {
  return (
    <div className="rounded-[28px] bg-secondary p-4 text-secondary-foreground">
      <p className="font-mono text-4xl leading-none font-semibold text-primary tabular-nums">
        {value === null ? "–" : formatNumber(value)}
      </p>
      <p className="mt-2 text-sm font-extrabold text-balance">{label}</p>
    </div>
  );
}
