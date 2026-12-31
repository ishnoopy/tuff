import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkLabel, perHundredFrom, perHundredProblem } from "./ownFood";
import { kcalRange, kcalState, proteinState } from "./targetState";

describe("targets.ts", () => {
  it("is the same file as the server's", () => {
    const read = (file: string) =>
      readFileSync(path.join(__dirname, file), "utf8");
    expect(read("targets.ts")).toBe(
      read("../../../backend/src/utils/nutrition/targets.ts"),
    );
  });
});

describe("day state", () => {
  it.each([
    [2770, 2630, 2910],
    [2270, 2160, 2380],
    [1200, 1140, 1260],
  ])("range of %i", (target, from, to) => {
    expect(kcalRange(target)).toEqual({ from, to });
    expect(kcalState(from - 1, target).state).toBe("below");
    expect(kcalState(from, target).state).toBe("inRange");
    expect(kcalState(to, target).state).toBe("inRange");
    expect(kcalState(to + 1, target).state).toBe("above");
  });

  it("keeps protein in range from 10 g under, and never over", () => {
    expect(proteinState(164, 175)).toEqual({ left: 11, state: "below" });
    expect(proteinState(165, 175).state).toBe("inRange");
    expect(proteinState(260, 175).state).toBe("inRange");
  });
});

describe("label values", () => {
  const chips = { kcal: 150, proteinG: 3, carbsG: 18, fatG: 8, fiberG: null };

  it("rescales a serving to 100 g and refuses what no food has", () => {
    expect(perHundredFrom(chips, 30)).toEqual({
      kcal: 500,
      proteinG: 10,
      carbsG: 60,
      fatG: 26.67,
      fiberG: null,
    });
    expect(perHundredProblem(perHundredFrom(chips, 30))).toBeNull();
    expect(perHundredProblem(perHundredFrom(chips, 3))).toMatch(/serving size/);
  });

  it("spots kilojoules and a wrong number, and accepts rounding", () => {
    expect(checkLabel(150, chips)).toMatchObject({ kind: "fine" });
    expect(checkLabel(650, chips)).toMatchObject({ kind: "kilojoules", kcal: 155 });
    expect(checkLabel(350, chips)).toMatchObject({ kind: "off", macroKcal: 156 });
    expect(checkLabel(0, chips)).toBeNull();
  });
});
