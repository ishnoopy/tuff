import { macrosFor } from "@/lib/food/macros";
import type { DayEntry, FoodLog, FoodLogChanges } from "@/lib/food/types";

/** A food save that is not on the server: still waiting, or refused by it. */
export type QueuedChange = { failed: boolean } & (
  | { kind: "create"; entry: FoodLog }
  | { kind: "update"; clientId: string; changes: FoodLogChanges }
  | { kind: "delete"; clientId: string }
);

function withChanges(entry: DayEntry, changes: FoodLogChanges): DayEntry {
  const changed = { ...entry, ...changes };
  return { ...changed, ...macrosFor(changed, changed) };
}

/**
 * Plays the queue, in the order the user acted, over what the server last sent.
 * Nothing is written to the query cache early, so there is nothing to roll back.
 */
export function applyQueue(
  saved: FoodLog[],
  queue: QueuedChange[],
): DayEntry[] {
  const entries = new Map<string, DayEntry>(
    saved.map((entry) => [entry.clientId, { ...entry, sync: "saved" }]),
  );

  for (const change of queue) {
    const sync = change.failed ? "failed" : "waiting";
    switch (change.kind) {
      case "create":
        entries.set(change.entry.clientId, { ...change.entry, sync });
        break;
      case "update": {
        const entry = entries.get(change.clientId);
        if (entry) {
          entries.set(change.clientId, {
            ...withChanges(entry, change.changes),
            // A failed create stays failed however many edits follow it.
            sync: entry.sync === "failed" ? "failed" : sync,
          });
        }
        break;
      }
      case "delete":
        if (!change.failed) entries.delete(change.clientId);
        break;
    }
  }
  return [...entries.values()];
}
