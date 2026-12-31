import type { WeightHistory } from "@/hooks/query/useWeights";

/** "Trend 79.7 kg · down 0.3 this week", or why it is too early to say. */
export function describeTrend(
  trend: NonNullable<WeightHistory["trend"]>,
): string {
  const headline = `Trend ${trend.kg.toFixed(1)} kg`;
  if (trend.isSettling) {
    return `${headline} · settling, needs about two weeks of weigh-ins`;
  }
  const change = trend.weekChangeKg ?? 0;
  if (Math.abs(change) < 0.05) return `${headline} · steady this week`;
  return `${headline} · ${change < 0 ? "down" : "up"} ${Math.abs(change).toFixed(1)} this week`;
}
