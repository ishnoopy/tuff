"use client";

import { HomeCard } from "@/components/food/HomeCard";
import { Button } from "@/components/ui/button";
import type { CheckIn } from "@/hooks/query/useCheckIn";
import type { NutritionSetup } from "@/hooks/query/useNutritionSetup";
import type { WeightHistory } from "@/hooks/query/useWeights";
import {
  describeEvidence,
  isCheckInPutOff,
  putOffCheckIn,
} from "@/lib/food/checkIn";
import { MEAL_LABELS } from "@/lib/food/meals";
import {
  removeDraft,
  unfinishedDraft,
} from "@/lib/food/recipeDraft";
import type { Meal } from "@/lib/food/types";
import Link from "next/link";
import { useState } from "react";

/** A trend this far from the weight the targets were set for makes them stale. */
const STALE_TARGET_KG = 2;
const DISMISSED_KEY = "tuff-recalculate-dismissed";

interface HomeCardsProps {
  today: string;
  checkIn?: CheckIn | null;
  setup?: NutritionSetup;
  trend: WeightHistory["trend"];
  /** A usual meal yesterday has nothing in, or null. */
  missingMeal: Meal | null;
  onAddMissingMeal: () => void;
  onYesterdayComplete: () => void;
}

/** The one thing worth asking today: a recipe left half done, then setup, then yesterday's gap, then the check-in, then stale targets. */
export function HomeCards({
  today,
  checkIn,
  setup,
  trend,
  missingMeal,
  onAddMissingMeal,
  onYesterdayComplete,
}: HomeCardsProps) {
  const [dismissed, setDismissed] = useState(() =>
    localStorage.getItem(DISMISSED_KEY),
  );

  const [isPutOff, setIsPutOff] = useState(() => isCheckInPutOff(today));
  const [draft, setDraft] = useState(unfinishedDraft);

  if (draft) {
    const name = draft.name || "your recipe";
    return (
      <HomeCard
        label="Unfinished recipe"
        title={`Finish ${name}?`}
        body="It's kept on this phone until you save it."
      >
        <Button asChild>
          <Link href={`/food/recipes/${draft.key}`}>Continue</Link>
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            removeDraft(draft.key);
            setDraft(unfinishedDraft());
          }}
        >
          Discard
        </Button>
      </HomeCard>
    );
  }

  if (setup && !setup.isSetUp) {
    return (
      <HomeCard
        label="Set up targets"
        title="Set your targets"
        body="We work them out from your profile. Logging works without them."
      >
        <Button asChild>
          <Link href="/food/targets">Set up</Link>
        </Button>
      </HomeCard>
    );
  }

  if (missingMeal) {
    const name = MEAL_LABELS[missingMeal].toLowerCase();
    return (
      <HomeCard label="Yesterday" title={`Yesterday has no ${name}.`}>
        <Button onClick={onAddMissingMeal}>Add {name}</Button>
        <Button variant="outline" onClick={onYesterdayComplete}>
          That&apos;s all I ate
        </Button>
      </HomeCard>
    );
  }

  if (checkIn && !checkIn.isRecorded && !isPutOff) {
    return (
      <HomeCard
        label="Weekly check-in"
        title="Weekly check-in is ready"
        body={`Last week had ${describeEvidence(checkIn.lastWeek)}.`}
      >
        <Button asChild>
          <Link href="/food/check-in">Open</Link>
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            putOffCheckIn(today);
            setIsPutOff(true);
          }}
        >
          Not today
        </Button>
      </HomeCard>
    );
  }

  const target = setup?.targets[0];
  const moved = target && trend ? trend.kg - target.weightKgUsed : 0;
  if (
    target &&
    Math.abs(moved) >= STALE_TARGET_KG &&
    dismissed !== target.effectiveFrom
  ) {
    return (
      <HomeCard
        label="Recalculate targets"
        title={`Your trend weight moved ${Math.abs(moved).toFixed(1)} kg since your targets were set.`}
      >
        <Button asChild>
          <Link href="/food/targets">Recalculate</Link>
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            localStorage.setItem(DISMISSED_KEY, target.effectiveFrom);
            setDismissed(target.effectiveFrom);
          }}
        >
          Keep them
        </Button>
      </HomeCard>
    );
  }
  return null;
}
