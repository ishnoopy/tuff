import { ILog } from "@/types";

const MAX_WEIGHT_KG = 250;
/** RPE at or under this means the lifter had reps in reserve last time. */
const ROOM_TO_GROW_RPE = 8;

export interface NextWeightHint {
  /** Top working weight last session, in kg. */
  from: number;
  /** Suggested top working weight today, in kg. */
  to: number;
}

/**
 * Suggests a heavier top set when last session left room: RPE 8 or under.
 * Light lifts step by 1 kg and the rest by 2.5 kg, the smallest jumps most
 * gyms can load. Returns null for bodyweight lifts and for sessions with no
 * effort rating, where there is nothing to judge the jump on.
 */
export function getNextWeightHint(lastLog?: ILog): NextWeightHint | null {
  const rpe = lastLog?.rateOfPerceivedExertion;
  if (!lastLog || !rpe || rpe > ROOM_TO_GROW_RPE) return null;

  const from = Math.max(0, ...lastLog.sets.map((set) => set.weight));
  if (from === 0) return null;

  const to = from + (from < 20 ? 1 : 2.5);
  return to <= MAX_WEIGHT_KG ? { from, to } : null;
}
