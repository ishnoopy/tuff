"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { getExerciseHistory } from "@/hooks/query/useLog";
import { cn, getRpeLabel } from "@/lib/utils";
import {
  buildSessionExport,
  type LoggedSession,
} from "@/lib/workoutSession";
import { ILog } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { format, isToday, isYesterday } from "date-fns";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

const formatKg = (value: number) => `${value.toLocaleString("en-US")} kg`;

const formatSessionDate = (dateKey: string) => {
  // Parsed with a time so the key reads as a local day, not UTC midnight.
  const date = new Date(`${dateKey}T00:00:00`);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(
    date,
    date.getFullYear() === new Date().getFullYear()
      ? "EEE, MMM d"
      : "EEE, MMM d, yyyy",
  );
};

const formatSessionDuration = (session: LoggedSession) => {
  if (!session.durationSource) return null;
  const minutes = Math.max(1, Math.round(session.stats.durationSeconds / 60));
  // Log timestamps start at the first finished exercise, so that figure is a floor.
  return `${session.durationSource === "log_timestamps" ? "~" : ""}${minutes} min`;
};

const formatSets = (log: ILog) =>
  log.sets
    .map((set) => `${set.reps}×${set.weight > 0 ? set.weight : "BW"}`)
    .join("  ");

/** Copies the session as JSON, shaped for pasting into an LLM chat. */
export function CopySessionButton({
  session,
  className,
}: {
  session: LoggedSession;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(buildSessionExport(session), null, 2),
      );
      setCopied(true);
    } catch (error) {
      console.error(
        "Failed to copy session JSON:",
        error instanceof Error ? error.message : error,
      );
      toast.error("Couldn't copy. Your browser blocked clipboard access.");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className={cn("w-full", className)}
      onClick={handleCopy}
    >
      {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      <span aria-live="polite">
        {copied ? "Copied. Paste it into any AI chat" : "Copy as JSON"}
      </span>
    </Button>
  );
}

const trendChartConfig = {
  value: { label: "Top set", color: "var(--chart-5)" },
} satisfies ChartConfig;

/** Line of the heaviest set per session for one exercise; loads only when its row opens. */
function ExerciseTrend({ log }: { log: ILog }) {
  const exerciseId = log.exerciseId?.id ?? "";
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["exerciseHistory", exerciseId],
    queryFn: () => getExerciseHistory(exerciseId),
    enabled: !!exerciseId,
    select: (response) => response.data,
  });

  const trend = useMemo(() => {
    const history = [...(data ?? [])].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    // Bodyweight lifts log 0 kg every time, so their progress shows in reps instead.
    const usesWeight = history.some((entry) =>
      entry.sets.some((set) => set.weight > 0),
    );
    const points = history
      .filter((entry) => entry.sets.length > 0)
      .map((entry) => ({
        id: entry.id,
        label: format(new Date(entry.createdAt), "MMM d"),
        value: Math.max(
          ...entry.sets.map((set) => (usesWeight ? set.weight : set.reps)),
        ),
      }));
    return { points, unit: usesWeight ? "kg" : "reps" };
  }, [data]);

  if (isLoading) {
    return (
      <div
        aria-hidden
        className="h-36 animate-pulse rounded-xl bg-muted motion-reduce:animate-none"
      />
    );
  }

  if (error) {
    return (
      <p className="text-sm font-medium text-muted-foreground">
        Couldn&apos;t load the trend.{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="cursor-pointer font-black text-foreground underline underline-offset-4"
        >
          Try again
        </button>
      </p>
    );
  }

  const { points, unit } = trend;

  if (points.length < 2) {
    return (
      <p className="text-sm font-medium text-muted-foreground">
        One session so far. Log this exercise again and the trend line starts
        here.
      </p>
    );
  }

  const first = points[0].value;
  const latest = points[points.length - 1].value;
  const change = latest - first;
  const current = points.find((point) => point.id === log.id);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground">
        Top set{" "}
        <span className="font-mono font-semibold tabular-nums text-foreground">
          {first} → {latest} {unit}
        </span>{" "}
        over {points.length} sessions
        {change !== 0 && (
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {" "}
            ({change > 0 ? "+" : ""}
            {Math.round(change * 100) / 100})
          </span>
        )}
      </p>
      <ChartContainer
        config={trendChartConfig}
        className="aspect-auto h-36 w-full"
      >
        <LineChart
          accessibilityLayer
          data={points}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="id"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={24}
            tickFormatter={(id: string) =>
              points.find((point) => point.id === id)?.label ?? ""
            }
          />
          <YAxis
            width={36}
            tickLine={false}
            axisLine={false}
            domain={["auto", "auto"]}
            allowDecimals={false}
            className="font-mono"
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => payload?.[0]?.payload?.label}
                formatter={(value) => (
                  <span className="font-mono font-semibold tabular-nums">
                    {value} {unit}
                  </span>
                )}
              />
            }
          />
          <Line
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            dot={{ r: 2.5, fill: "var(--color-value)" }}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          {current && (
            <ReferenceDot
              x={current.id}
              y={current.value}
              r={5}
              fill="var(--chart-2)"
              stroke="var(--card)"
              strokeWidth={2}
            />
          )}
        </LineChart>
      </ChartContainer>
      {current && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span aria-hidden className="size-2 rounded-full bg-chart-2" />
          This session
        </p>
      )}
    </div>
  );
}

function SessionStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="font-mono text-sm font-semibold tabular-nums text-foreground">
        {value}
      </dd>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
    </div>
  );
}

interface WorkoutSessionsProps {
  sessions: LoggedSession[];
  /** Extra controls shown under an opened exercise, e.g. edit and delete. */
  renderExerciseActions?: (log: ILog) => ReactNode;
}

/**
 * Sessions as rows that open to their exercises; each exercise opens to its
 * trend line. Rows sit on the parent surface, so wrap this in the card.
 */
export function WorkoutSessions({
  sessions,
  renderExerciseActions,
}: WorkoutSessionsProps) {
  return (
    <Accordion type="multiple" className="divide-y divide-border">
      {sessions.map((session) => {
        const { stats } = session;
        const duration = formatSessionDuration(session);

        return (
          <AccordionItem
            key={session.key}
            value={session.key}
            className="border-b-0"
          >
            <AccordionTrigger className="min-h-14 items-center py-3 hover:no-underline">
              <span className="min-w-0">
                <span className="block truncate text-base font-black leading-tight text-card-foreground">
                  {session.workoutTitle}
                </span>
                <span className="mt-0.5 block truncate text-sm font-medium text-muted-foreground">
                  {[
                    formatSessionDate(session.date),
                    `${stats.exerciseCount} ${stats.exerciseCount === 1 ? "exercise" : "exercises"}`,
                    duration,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-4">
              <dl className="grid grid-cols-4 gap-2">
                <SessionStat label="Time" value={duration ?? "–"} />
                <SessionStat label="Sets" value={String(stats.totalSets)} />
                <SessionStat
                  label="Volume"
                  value={formatKg(stats.totalVolume)}
                />
                <SessionStat
                  label="Avg RPE"
                  value={stats.averageRpe ? String(stats.averageRpe) : "–"}
                />
              </dl>

              <Accordion
                type="single"
                collapsible
                className="divide-y divide-border/70 rounded-2xl bg-muted/45 px-3"
              >
                {session.logs.map((log) => (
                  <AccordionItem
                    key={log.id}
                    value={log.id}
                    className="border-b-0"
                  >
                    <AccordionTrigger className="min-h-12 items-center py-2.5 hover:no-underline">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-sm font-black leading-tight">
                            {log.exerciseId?.name ?? "Unknown exercise"}
                          </span>
                          {log.rateOfPerceivedExertion && (
                            <span className="shrink-0 text-xs font-medium text-muted-foreground">
                              RPE {log.rateOfPerceivedExertion}
                              <span className="sr-only">
                                , {getRpeLabel(log.rateOfPerceivedExertion)}
                              </span>
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block whitespace-pre-wrap font-mono text-xs font-semibold tabular-nums text-muted-foreground">
                          {formatSets(log)}
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3 pb-3">
                      <ExerciseTrend log={log} />
                      {log.notes && (
                        <p className="max-w-[65ch] text-sm font-medium text-foreground/85">
                          {log.notes}
                        </p>
                      )}
                      {renderExerciseActions?.(log)}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>

              <CopySessionButton session={session} />
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}
