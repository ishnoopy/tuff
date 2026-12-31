"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { WeightHistory } from "@/hooks/query/useWeights";
import { addDays, daysBetween } from "@/lib/food/dates";
import { describeTrend } from "@/lib/food/weight";
import { format, parseISO } from "date-fns";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

const DAYS_SHOWN = 90;
/** The server starts a new trend after this long without a weigh-in, so the line must not cross it. */
const TREND_BREAK_DAYS = 15;

const config = {
  weightKg: { label: "Scale", color: "var(--muted-foreground)" },
  trendKg: { label: "Trend", color: "var(--foreground)" },
};

type Entry = WeightHistory["entries"][number];

interface Point {
  /** Days since the first one shown, so missed days take up room. */
  day: number;
  localDate: string;
  weightKg: number | null;
  trendKg: number | null;
}

function toPoints(entries: Entry[]): Point[] {
  return entries.flatMap((entry, index) => {
    const point = { day: daysBetween(entries[0].localDate, entry.localDate), ...entry };
    const previous = entries[index - 1];
    const isBreak =
      previous &&
      daysBetween(previous.localDate, entry.localDate) >= TREND_BREAK_DAYS;
    return isBreak
      ? [
          {
            day: point.day - 1,
            localDate: addDays(entry.localDate, -1),
            weightKg: null,
            trendKg: null,
          },
          point,
        ]
      : [point];
  });
}

const shortDate = (localDate: string) => format(parseISO(localDate), "MMM d");

/** Weigh-ins as dots and the trend through them as a line, with every number in a list below. */
export function WeightTrend({ entries, trend }: WeightHistory) {
  const latest = entries.at(-1);
  if (!latest || !trend) {
    return (
      <p className="rounded-[28px] border border-border bg-card p-4 text-sm font-medium">
        Your weight trend shows up here after your first weigh-in.
      </p>
    );
  }

  const from = addDays(latest.localDate, -DAYS_SHOWN);
  const shown = entries.filter(({ localDate }) => localDate >= from);

  return (
    <section
      aria-labelledby="weight-trend"
      className="rounded-[28px] border border-border bg-card p-4"
    >
      <h2 id="weight-trend" className="font-black">
        Weight
      </h2>
      <p className="mt-0.5 text-sm font-medium tabular-nums">
        {describeTrend(trend)}
      </p>

      {shown.length > 1 && (
        <>
          <ul className="mt-3 flex gap-4 text-xs font-medium">
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-foreground" /> Trend
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-muted-foreground" /> Scale
            </li>
          </ul>
          <Chart points={toPoints(shown)} firstDate={shown[0].localDate} />
        </>
      )}

      <Accordion type="single" collapsible className="mt-1">
        <AccordionItem value="all">
          <AccordionTrigger className="pb-1 font-extrabold">
            Every weigh-in
          </AccordionTrigger>
          <AccordionContent>
            <table className="mt-2 w-full text-sm tabular-nums">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="pb-1 font-medium">Date</th>
                  <th className="pb-1 text-right font-medium">Scale, kg</th>
                  <th className="pb-1 text-right font-medium">Trend, kg</th>
                </tr>
              </thead>
              <tbody>
                {entries.toReversed().map((entry) => (
                  <tr key={entry.localDate} className="border-t border-border">
                    <td className="py-2 font-medium">
                      {format(parseISO(entry.localDate), "EEE, MMM d, yyyy")}
                    </td>
                    <td className="py-2 text-right font-mono">
                      {entry.weightKg.toFixed(1)}
                    </td>
                    <td className="py-2 text-right font-mono font-semibold">
                      {entry.trendKg.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}

function Chart({ points, firstDate }: { points: Point[]; firstDate: string }) {
  return (
    <ChartContainer
      config={config}
      className="mt-2 aspect-auto h-48 w-full touch-pan-y"
    >
      <LineChart
        accessibilityLayer
        data={points}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="day"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
          allowDecimals={false}
          tickFormatter={(day: number) => shortDate(addDays(firstDate, day))}
        />
        <YAxis
          width={36}
          tickLine={false}
          axisLine={false}
          tickCount={4}
          domain={[
            (min: number) => Math.floor(min - 0.3),
            (max: number) => Math.ceil(max + 0.3),
          ]}
          className="font-mono"
        />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={({ active, payload }) => {
            const point: Point | undefined = payload?.[0]?.payload;
            if (!active || point?.trendKg == null || point.weightKg == null) {
              return null;
            }
            return (
              <div className="rounded-xl border border-border bg-background px-3 py-2 text-xs shadow-md">
                <p className="font-medium">{shortDate(point.localDate)}</p>
                <p className="mt-1 flex items-center gap-1.5 tabular-nums">
                  <span className="h-0.5 w-3 bg-foreground" />
                  <strong>{point.trendKg.toFixed(1)} kg</strong> trend
                </p>
                <p className="flex items-center gap-1.5 tabular-nums">
                  <span className="mx-0.5 size-2 rounded-full bg-muted-foreground" />
                  <strong>{point.weightKg.toFixed(1)} kg</strong> scale
                </p>
              </div>
            );
          }}
        />
        <Line
          dataKey="weightKg"
          stroke="none"
          dot={{ r: 3, fill: "var(--color-weightKg)", fillOpacity: 0.7, stroke: "none" }}
          activeDot={{ r: 5, fill: "var(--color-weightKg)" }}
          isAnimationActive={false}
        />
        <Line
          dataKey="trendKg"
          type="linear"
          stroke="var(--color-trendKg)"
          strokeWidth={2.5}
          strokeLinecap="round"
          dot={false}
          activeDot={{ r: 5, fill: "var(--color-trendKg)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
