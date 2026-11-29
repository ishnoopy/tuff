import { describe, expect, it } from "vitest";
import { planSync } from "../scripts/sync-workout-guide.js";

describe("planSync", () => {
  const builtIns = [
    { _id: "a", name: "Push-Up" },
    { _id: "b", name: "Old Renamed Squat", slug: "squat" },
    { _id: "c", name: "Barbell Bench Press - Medium Grip" },
  ];
  const guide = [
    { slug: "push-up", name: "Push Up" },
    { slug: "squat", name: "Squat" },
    { slug: "bench-press", name: "Bench Press" },
  ];

  it("reuses built-ins by slug then name, inserts the rest, archives the unmatched", () => {
    const { matches, toArchive } = planSync(builtIns, guide);

    expect(matches.map((m) => m.existing?._id)).toEqual(["a", "b", undefined]);
    expect(toArchive.map((e) => e._id)).toEqual(["c"]);
  });
});
