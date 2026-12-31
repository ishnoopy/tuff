"use client";

import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { Calendar } from "@/components/ui/calendar";
import { useGetStats } from "@/hooks/query/useStats";
import { queryClient } from "@/lib/query-client";
import { cn } from "@/lib/utils";
import { addDays, format, isSameDay, startOfWeek, subWeeks } from "date-fns";
import { AlertCircle, CalendarIcon, CheckIcon, FlameIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

const WEEKS_FOR_PACE = 4;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
        {value}
      </dd>
      <dt className="mt-1.5 text-xs font-medium text-muted-foreground">
        {label}
      </dt>
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-hidden className="space-y-5">
      <div className="h-44 animate-pulse rounded-3xl bg-muted motion-reduce:animate-none" />
      <div className="h-80 animate-pulse rounded-3xl bg-muted/70 motion-reduce:animate-none" />
    </div>
  );
}

export default function StatsPage() {
  const router = useRouter();
  const {
    data: statsData,
    isLoading,
    error,
  } = useGetStats({ queryKey: ["stats"] });

  const totalLogs = statsData?.totalLogs || 0;
  const exercisesThisWeek = statsData?.exercisesThisWeek || 0;
  const streak = statsData?.streak || 0;

  const { trainedDays, week, daysThisWeek, weeklyPace } = useMemo(() => {
    // Parsed with a time so each key reads as a local day, not UTC midnight.
    const days = (statsData?.datesWithWorkouts ?? []).map(
      (dateKey) => new Date(`${dateKey}T00:00:00`),
    );
    const today = new Date();
    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const thisWeek = Array.from({ length: 7 }, (_, index) => {
      const date = addDays(weekStart, index);
      return {
        date,
        trained: days.some((day) => isSameDay(day, date)),
        isToday: isSameDay(date, today),
        isFuture: date > today,
      };
    });
    // The four full weeks before this one; the current week would drag the average down until Sunday.
    const paceStart = subWeeks(weekStart, WEEKS_FOR_PACE);
    const recentDays = days.filter(
      (day) => day >= paceStart && day < weekStart,
    ).length;

    return {
      trainedDays: days,
      week: thisWeek,
      daysThisWeek: thisWeek.filter((day) => day.trained).length,
      weeklyPace: recentDays / WEEKS_FOR_PACE,
    };
  }, [statsData?.datesWithWorkouts]);

  const header = (
    <PageHeader title="Stats" subtitle="How often you show up, and for how long." />
  );

  if (isLoading) {
    return (
      <div className="min-h-screen pb-nav">
        <div className="mx-auto max-w-2xl p-4">
          {header}
          <Skeleton />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen pb-nav">
        <div className="mx-auto max-w-2xl p-4">
          {header}
          <ErrorState
            icon={AlertCircle}
            title="Couldn't load your stats"
            description="Check your connection and try again."
            action={{
              label: "Try again",
              onClick: () =>
                queryClient.invalidateQueries({ queryKey: ["stats"] }),
            }}
          />
        </div>
      </div>
    );
  }

  if (totalLogs === 0) {
    return (
      <div className="min-h-screen pb-nav">
        <div className="mx-auto max-w-2xl p-4">
          {header}
          <EmptyState
            icon={CalendarIcon}
            title="Nothing to count yet"
            description="Log one exercise and your first training day lands on the calendar."
            action={{
              label: "Log a workout",
              onClick: () => router.push("/log"),
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-nav">
      <div className="mx-auto max-w-2xl p-4">
        {header}

        <div className="space-y-5">
          <section
            aria-labelledby="this-week"
            className="rounded-3xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="this-week" className="text-xl font-black">
                This week
              </h2>
              <p className="text-sm font-medium text-muted-foreground">
                {daysThisWeek} {daysThisWeek === 1 ? "day" : "days"} ·{" "}
                {exercisesThisWeek}{" "}
                {exercisesThisWeek === 1 ? "exercise" : "exercises"}
              </p>
            </div>

            <ol className="mt-4 grid grid-cols-7 gap-1.5">
              {week.map((day) => (
                <li
                  key={day.date.toISOString()}
                  className="flex flex-col items-center gap-1.5"
                  aria-label={`${format(day.date, "EEEE")}: ${
                    day.trained
                      ? "trained"
                      : day.isFuture
                        ? "upcoming"
                        : day.isToday
                          ? "not trained yet"
                          : "rest day"
                  }`}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "text-xs",
                      day.isToday
                        ? "font-black text-foreground"
                        : "font-medium text-muted-foreground",
                    )}
                  >
                    {format(day.date, "EEEEE")}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "flex aspect-square w-full max-w-11 items-center justify-center rounded-full",
                      day.trained
                        ? "bg-chart-4 text-card"
                        : day.isToday
                          ? "border-2 border-foreground"
                          : day.isFuture
                            ? "border border-dashed border-border"
                            : "bg-muted",
                    )}
                  >
                    {/* The check carries "done" for anyone who cannot tell the green from the sand. */}
                    {day.trained && <CheckIcon className="size-4" strokeWidth={3} />}
                  </span>
                </li>
              ))}
            </ol>

            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4">
              <div>
                <dd className="flex items-center gap-1.5 font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
                  <FlameIcon
                    className={cn(
                      "size-5",
                      streak > 0 ? "text-accent" : "text-muted-foreground",
                    )}
                    aria-hidden
                  />
                  {streak}
                </dd>
                <dt className="mt-1.5 text-xs font-medium text-muted-foreground">
                  day streak
                </dt>
              </div>
              <Stat
                label={`days a week, last ${WEEKS_FOR_PACE} weeks`}
                value={weeklyPace.toFixed(1)}
              />
              <Stat
                label="exercises logged, all time"
                value={totalLogs.toLocaleString("en-US")}
              />
            </dl>
          </section>

          <section
            aria-labelledby="calendar"
            className="rounded-3xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="calendar" className="text-xl font-black">
                Training days
              </h2>
              <p className="text-sm font-medium text-muted-foreground">
                {trainedDays.length.toLocaleString("en-US")} so far
              </p>
            </div>
            <div className="mt-2 flex justify-center">
              <Calendar
                modifiers={{ workout: trainedDays }}
                // No mode: react-day-picker renders plain cells instead of day buttons, so cells are styled directly.
                classNames={{
                  day: "flex aspect-square w-full min-w-(--cell-size) items-center justify-center text-sm select-none",
                  // The default fills today with the accent color, which read as a warning beside the green days.
                  today: "rounded-full ring-2 ring-inset ring-foreground font-black",
                }}
                modifiersClassNames={{
                  // Bold as well as green, so a trained day does not rest on color alone.
                  workout: "bg-chart-4/25! font-black text-foreground! rounded-full",
                }}
                className="rounded-(--radius) border-0"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
