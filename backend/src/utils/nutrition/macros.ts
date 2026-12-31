export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Null when the source does not say; never 0 for "unknown". */
  fiberG: number | null;
}

/** Rounds to `decimals` places, half up. The epsilon undoes binary error, so 1.005 rounds to 1.01. */
export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Multiplies every value; an unknown fiber stays unknown. */
export function multiplyMacros(macros: Macros, factor: number): Macros {
  return {
    kcal: macros.kcal * factor,
    proteinG: macros.proteinG * factor,
    carbsG: macros.carbsG * factor,
    fatG: macros.fatG * factor,
    fiberG: macros.fiberG === null ? null : macros.fiberG * factor,
  };
}

/** The rounding every saved entry uses: whole kcal, one decimal for the rest. */
export function roundMacros(macros: Macros): Macros {
  return {
    kcal: roundTo(macros.kcal, 0),
    proteinG: roundTo(macros.proteinG, 1),
    carbsG: roundTo(macros.carbsG, 1),
    fatG: roundTo(macros.fatG, 1),
    fiberG: macros.fiberG === null ? null : roundTo(macros.fiberG, 1),
  };
}
