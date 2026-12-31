"use client";

import { Chip, ChipRow } from "@/components/food/Chip";
import { FormHeader } from "@/components/food/FormHeader";
import { NumberTile } from "@/components/food/NumberTile";
import { TargetPanel } from "@/components/food/TargetPanel";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  type NutritionSetup,
  useSaveNutritionSetup,
} from "@/hooks/query/useNutritionSetup";
import { useSaveWeighIn } from "@/hooks/query/useWeights";
import { useGoBack } from "@/hooks/useGoBack";
import { parseNumber } from "@/lib/food/amounts";
import { localDateOf } from "@/lib/food/dates";
import { formatNumber } from "@/lib/food/macros";
import {
  calorieFloor,
  fatFloor,
  type FormulaSex,
  type GoalMode,
  maintenanceKcal,
  noDeficitReason,
  RATE_CHOICES,
  restingKcal,
  type TargetInputs,
  targetsFrom,
  targetsFromManual,
} from "@/lib/food/targets";
import { useState } from "react";
import { toast } from "sonner";

const GOALS: [GoalMode, string][] = [
  ["cut", "Cut"],
  ["lean_bulk", "Lean bulk"],
  ["recomp", "Recomp"],
];

const FORMULAS: [FormulaSex, string][] = [
  ["male", "Male"],
  ["female", "Female"],
  ["none", "Skip"],
];

const ACTIVITIES: [factor: number, name: string, description: string][] = [
  [1.2, "Sedentary", "Desk job, little walking, no regular training."],
  [1.375, "Lightly active", "Desk job plus lifting 3 to 4 days a week."],
  [1.55, "Moderately active", "Lifting 4 to 6 days a week plus an active day."],
  [1.725, "Very active", "On your feet all day, plus training."],
  [1.9, "Extremely active", "Heavy manual work, plus training."],
];

const NO_DEFICIT_REASONS = {
  age: "Cutting isn't offered under 18.",
  bmi: "Cutting isn't offered at this weight for your height.",
  floor:
    "Cutting isn't offered: the lowest target the app sets is already above what you burn.",
};

const FAST_CUT_PCT = -0.75;

const asText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value);

const signed = (value: number, decimals: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(decimals)}`;

/** Goal and body numbers in, daily targets out, recomputed as they change. */
export function SetupForm({ setup }: { setup: NutritionSetup }) {
  const { prefill, isSetUp, measuredKcal } = setup;
  const goBack = useGoBack("/food");
  const saveSetup = useSaveNutritionSetup();
  const saveWeighIn = useSaveWeighIn();

  const [chosenGoal, setChosenGoal] = useState({
    goalMode: prefill.goalMode,
    ratePctPerWeek: prefill.ratePctPerWeek,
  });
  const [weight, setWeight] = useState("");
  const [isMorningWeight, setIsMorningWeight] = useState(false);
  const [height, setHeight] = useState(asText(prefill.heightCm));
  const [age, setAge] = useState(asText(prefill.age));
  const [bodyFat, setBodyFat] = useState(asText(prefill.bodyFatPct));
  const [sexForFormula, setSexForFormula] = useState(prefill.sexForFormula);
  const [activityFactor, setActivityFactor] = useState(prefill.activityFactor);
  const [manual, setManual] = useState(
    prefill.manualTarget && {
      kcal: asText(prefill.manualTarget.kcal),
      proteinG: asText(prefill.manualTarget.proteinG),
      fatG: asText(prefill.manualTarget.fatG),
    },
  );

  // An empty weight means the one shown as its placeholder.
  const weightKg = parseNumber(weight) ?? prefill.weightKg;
  const heightCm = parseNumber(height);
  const years = parseNumber(age);
  const bodyFatPct = parseNumber(bodyFat);
  const problem = bodyProblem({ weightKg, heightCm, years, bodyFatPct });

  const inputs: TargetInputs | null =
    weightKg && heightCm && years && sexForFormula && !problem
      ? {
          ...chosenGoal,
          weightKg,
          heightCm,
          age: Math.floor(years),
          bodyFatPct,
          sexForFormula,
          activityFactor,
        }
      : null;

  // Once check-ins have measured the burn, the formula is no longer needed.
  const maintenance = inputs && (measuredKcal ?? maintenanceKcal(inputs));
  const noDeficit =
    inputs && maintenance ? noDeficitReason(inputs, maintenance) : null;
  const goal =
    noDeficit && chosenGoal.ratePctPerWeek < 0
      ? { goalMode: "recomp" as const, ratePctPerWeek: 0 }
      : chosenGoal;
  const calculated =
    inputs && maintenance
      ? targetsFrom(maintenance, { ...inputs, ...goal })
      : null;

  const manualTarget = manual && {
    kcal: Math.round(parseNumber(manual.kcal) ?? 0),
    proteinG: parseNumber(manual.proteinG) ?? 0,
    fatG: parseNumber(manual.fatG) ?? 0,
  };
  const leastKcal =
    inputs &&
    Math.max(
      calorieFloor(inputs.sexForFormula),
      noDeficit && maintenance ? maintenance - 10 : 0,
    );
  const manualProblem =
    manualTarget && inputs && leastKcal
      ? manualTarget.kcal < leastKcal
        ? `Calories can't be under ${formatNumber(leastKcal)}.`
        : manualTarget.kcal > 6000
          ? "Calories can't be over 6,000."
          : manualTarget.fatG < fatFloor(inputs)
            ? `Fat can't be under ${fatFloor(inputs)} g. That's 0.5 g per kg.`
            : null
      : null;
  const targets = manualTarget
    ? targetsFromManual(manualTarget)
    : calculated?.targets;
  const canSave = inputs !== null && !manualProblem;

  const submit = () => {
    if (!inputs || !canSave) return;
    const localDate = localDateOf(new Date());
    saveSetup.mutate(
      { ...inputs, ...goal, localDate, manualTarget },
      {
        onSuccess: () => {
          if (weight !== "" && isMorningWeight) {
            saveWeighIn({ localDate, weightKg: inputs.weightKg });
          }
          toast.success("Targets saved. You can change them any time.");
          goBack();
        },
        onError: () => {
          if (!navigator.onLine) {
            toast.error("Targets need a connection to save.");
          }
        },
      },
    );
  };

  const activity = ACTIVITIES.find(([factor]) => factor === activityFactor);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FormHeader
        title={isSetUp ? "Targets" : "Set your targets"}
        action={
          <Button type="submit" disabled={!canSave}>
            {saveSetup.isPending ? "Saving…" : isSetUp ? "Save" : "Use these"}
          </Button>
        }
      />

      <TargetPanel
        targets={targets}
        tag={
          manualTarget
            ? "Set by you"
            : measuredKcal
              ? "From your own data"
              : "Starting estimate"
        }
        emptyText={
          problem ??
          (weightKg && heightCm && years
            ? "Pick a formula to see your targets."
            : "Add your weight, height and age to see your targets.")
        }
        note={
          manualTarget || !calculated
            ? undefined
            : calculated.guard === "deficit_cap"
              ? `Capped at a 25% deficit. The app won't set a steeper cut.`
              : calculated.guard === "floor"
                ? `Held at ${formatNumber(calculated.targets.kcal)} kcal. The app won't go lower, so the pace will be slower than you picked.`
                : undefined
        }
      />

      <fieldset className="space-y-2">
        <legend className="mb-2 px-2 font-black">Goal and weekly pace</legend>
        <ChipRow>
          {GOALS.filter(([mode]) => mode !== "cut" || !noDeficit).map(
            ([mode, label]) => (
              <Chip
                key={mode}
                pressed={goal.goalMode === mode}
                onClick={() =>
                  setChosenGoal({
                    goalMode: mode,
                    ratePctPerWeek: RATE_CHOICES[mode][0],
                  })
                }
              >
                {label}
              </Chip>
            ),
          )}
        </ChipRow>
        <div
          role="group"
          aria-label="Pace per week"
          className="grid auto-cols-fr grid-flow-col gap-2"
        >
          {[...RATE_CHOICES[goal.goalMode]]
            .sort((a, b) => Math.abs(a) - Math.abs(b))
            .filter((rate) => rate >= 0 || !noDeficit)
            .map((rate) => (
              <Chip
                key={rate}
                className="h-14 flex-col gap-0 rounded-[20px] px-1 tabular-nums"
                pressed={goal.ratePctPerWeek === rate}
                onClick={() =>
                  setChosenGoal({ ...goal, ratePctPerWeek: rate })
                }
              >
                {rate === 0
                  ? "Hold weight"
                  : `${signed(rate, Number.isInteger(rate * 10) ? 1 : 2)}%`}
                {rate !== 0 && weightKg && (
                  <span className="text-xs font-medium">
                    {signed((rate / 100) * weightKg, 2)} kg
                  </span>
                )}
              </Chip>
            ))}
        </div>
        {noDeficit && (
          <p className="px-2 text-sm font-medium">
            {NO_DEFICIT_REASONS[noDeficit]}
          </p>
        )}
        {goal.ratePctPerWeek <= FAST_CUT_PCT && (
          <p className="px-2 text-sm font-medium text-pretty">
            This pace raises the odds of losing muscle and going flat in the
            gym. Fine for a short push. Most lifters hold more muscle at 0.5%.
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 px-2 font-black">About you</legend>
        <div className="grid grid-cols-2 gap-2">
          <NumberTile
            label="Weight"
            unit="kg"
            value={weight}
            onChange={setWeight}
            placeholder={asText(prefill.weightKg)}
          />
          <NumberTile
            label="Height"
            unit="cm"
            value={height}
            onChange={setHeight}
            placeholder=""
          />
          <NumberTile
            label="Age"
            value={age}
            onChange={setAge}
            placeholder=""
          />
          <NumberTile
            label="Body fat"
            unit="%"
            value={bodyFat}
            onChange={setBodyFat}
            placeholder="?"
          />
        </div>
        {weight !== "" && (
          <label className="flex min-h-11 items-center justify-between gap-3 px-2 text-sm font-medium">
            This is a morning weight. Save it as today&apos;s weigh-in.
            <Switch
              checked={isMorningWeight}
              onCheckedChange={setIsMorningWeight}
            />
          </label>
        )}
        <p className="px-2 text-sm font-medium text-muted-foreground text-pretty">
          Leave body fat empty if you&apos;re not sure. A wrong guess is worse
          than none.
        </p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 px-2 font-black">Formula</legend>
        <ChipRow>
          {FORMULAS.map(([value, label]) => (
            <Chip
              key={value}
              pressed={sexForFormula === value}
              onClick={() => setSexForFormula(value)}
            >
              {label}
            </Chip>
          ))}
        </ChipRow>
        <p className="px-2 text-sm font-medium text-muted-foreground">
          Used only to pick the energy formula. Skip uses the midpoint.
        </p>
      </fieldset>

      {!measuredKcal && (
      <div className="space-y-2">
        <p id="activity-label" className="px-2 font-black">
          Activity
        </p>
        <Select
          value={String(activityFactor)}
          onValueChange={(value) => setActivityFactor(Number(value))}
        >
          <SelectTrigger
            aria-labelledby="activity-label"
            className="w-full font-extrabold"
          >
            {activity?.[1]}
          </SelectTrigger>
          <SelectContent>
            {ACTIVITIES.map(([factor, name, description]) => (
              <SelectItem key={factor} value={String(factor)}>
                <span className="block max-w-72 py-1 whitespace-normal">
                  <span className="block font-extrabold">{name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {description}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="px-2 text-sm font-medium text-muted-foreground">
          {activity?.[2]} Between two? Pick the lower one.
        </p>
      </div>
      )}

      <Accordion type="multiple" defaultValue={manual ? ["manual"] : []}>
        <AccordionItem value="how">
          <AccordionTrigger className="px-2 font-black">
            How we work this out
          </AccordionTrigger>
          <AccordionContent className="px-2 text-pretty">
            {inputs && maintenance ? (
              <p>
                {measuredKcal
                  ? `Your logged food and weight trend show you burn about ${formatNumber(measuredKcal)} kcal a day.`
                  : `At rest you burn about ${formatNumber(Math.round(restingKcal(inputs)))} kcal (${bodyFatPct === null ? "Mifflin-St Jeor" : "Cunningham"}). Times ${activityFactor} for activity, that is ${formatNumber(maintenance)} kcal to hold your weight.`}{" "}
                Your pace changes it by{" "}
                {signed(
                  ((goal.ratePctPerWeek / 100) * inputs.weightKg * 7700) / 7,
                  0,
                )}{" "}
                kcal a day. Protein is {goal.goalMode === "cut" ? "2.2" : "2.0"} g
                per kg, fat 0.8 g per kg, and carbs fill the rest. Workouts
                don&apos;t add calories: they are already in what you burn.
              </p>
            ) : (
              <p>Fill in the numbers above to see the working.</p>
            )}
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="manual">
          <AccordionTrigger className="px-2 font-black">
            Set my own numbers
          </AccordionTrigger>
          <AccordionContent className="space-y-2">
            {manual ? (
              <>
                <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                  <NumberTile
                    label="kcal"
                    value={manual.kcal}
                    onChange={(kcal) => setManual({ ...manual, kcal })}
                  />
                  <NumberTile
                    label="Protein"
                    unit="g"
                    value={manual.proteinG}
                    onChange={(proteinG) => setManual({ ...manual, proteinG })}
                  />
                  <NumberTile
                    label="Fat"
                    unit="g"
                    value={manual.fatG}
                    onChange={(fatG) => setManual({ ...manual, fatG })}
                  />
                </div>
                {manualProblem && (
                  <p
                    role="alert"
                    className="px-2 text-sm font-medium text-destructive"
                  >
                    {manualProblem}
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setManual(null)}
                >
                  Back to calculated
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={!calculated}
                onClick={() =>
                  calculated &&
                  setManual({
                    kcal: String(calculated.targets.kcal),
                    proteinG: String(calculated.targets.proteinG),
                    fatG: String(calculated.targets.fatG),
                  })
                }
              >
                Start from these targets
              </Button>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <p className="px-2 text-xs font-medium text-muted-foreground">
        Only you can see your weight, height and age. Not medical advice.
      </p>
    </form>
  );
}

function bodyProblem({
  weightKg,
  heightCm,
  years,
  bodyFatPct,
}: {
  weightKg: number | null;
  heightCm: number | null;
  years: number | null;
  bodyFatPct: number | null;
}): string | null {
  if (weightKg !== null && (weightKg < 20 || weightKg > 500)) {
    return "Weight goes from 20 to 500 kg.";
  }
  if (heightCm !== null && (heightCm < 50 || heightCm > 300)) {
    return "Height goes from 50 to 300 cm.";
  }
  if (years !== null && (years < 13 || years > 120)) {
    return "Age goes from 13 to 120.";
  }
  if (bodyFatPct !== null && (bodyFatPct < 4 || bodyFatPct > 60)) {
    return "Body fat goes from 4 to 60%.";
  }
  return null;
}
