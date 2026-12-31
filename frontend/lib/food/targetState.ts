/** Where a day stands against one target. `left` is negative once past it. */
export interface TargetState {
  left: number;
  state: "below" | "inRange" | "above";
}

const roundToTen = (value: number) => Math.round(value / 10) * 10;

/** Within 5% of the target counts as in range; a day never needs to land on one exact number. */
export function kcalRange(target: number) {
  return { from: roundToTen(target * 0.95), to: roundToTen(target * 1.05) };
}

export function kcalState(eaten: number, target: number): TargetState {
  const { from, to } = kcalRange(target);
  const left = Math.round(target - eaten);
  if (eaten < from) return { left, state: "below" };
  return { left, state: eaten <= to ? "inRange" : "above" };
}

const PROTEIN_SLACK_G = 10;

/** More protein than the target is still in range. */
export function proteinState(eaten: number, target: number): TargetState {
  return {
    left: Math.round(target - eaten),
    state: eaten >= target - PROTEIN_SLACK_G ? "inRange" : "below",
  };
}
