import type { CheckIn } from "@/hooks/query/useCheckIn";
import { formatNumber } from "@/lib/food/macros";

const LATER_KEY = "tuff-check-in-later";

/** True when the user put the check-in card away today. It comes back tomorrow. */
export const isCheckInPutOff = (today: string) =>
  localStorage.getItem(LATER_KEY) === today;

export const putOffCheckIn = (today: string) =>
  localStorage.setItem(LATER_KEY, today);

const count = (value: number, noun: string) =>
  `${value} ${noun}${value === 1 ? "" : "s"}`;

/** "6 full days and 5 weigh-ins". */
export const describeEvidence = ({
  completeDays,
  weighIns,
}: CheckIn["lastWeek"]) =>
  `${count(completeDays, "full day")} and ${count(weighIns, "weigh-in")}`;

const signedPct = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}%`;

/** What last week's data says, in a title and a line. States numbers, never a judgement. */
export function describeWeek({ lastWeek, estimate }: CheckIn): {
  title: string;
  body: string;
} {
  switch (estimate.holdReason) {
    case "few_days":
    case "no_weigh_in":
      return {
        title: "Targets stay put this week.",
        body: `It takes 4 full days and 1 weigh-in to adjust. Last week had ${lastWeek.completeDays} and ${lastWeek.weighIns}.`,
      };
    case "gaps":
      return {
        title: "Targets stay put this week.",
        body: "Less than half of the last three weeks was fully logged. A few more full days and it can adjust again.",
      };
    case null: {
      const { trendChangeKg, trendChangePct, goalPct } = lastWeek;
      const change = Math.abs(trendChangeKg).toFixed(1);
      return {
        title:
          change === "0.0"
            ? "Your weight held steady."
            : `Your trend is ${trendChangeKg < 0 ? "down" : "up"} ${change} kg.`,
        body: `That's ${signedPct(trendChangePct)} in a week. Your goal is ${signedPct(goalPct)}.`,
      };
    }
  }
}

/** Where the burn estimate comes from and how far it moved. */
export function describeEstimate({ estimate }: CheckIn): string {
  const { previousKcal, kcal, weeks, holdReason } = estimate;
  if (holdReason) return `The burn estimate stays at ${formatNumber(kcal)} kcal.`;
  if (weeks < 2) {
    return "The burn estimate is still the starting one. It begins to follow your own data next week.";
  }
  const source =
    weeks < 3
      ? `The burn estimate is calibrating, week ${weeks} of 3.`
      : "The burn estimate comes from your last three weeks.";
  return kcal === previousKcal
    ? `${source} It stayed the same.`
    : `${source} It was ${formatNumber(previousKcal)} kcal.`;
}
