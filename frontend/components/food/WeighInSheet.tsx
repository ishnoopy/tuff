"use client";

import { AmountField } from "@/components/food/AmountField";
import { DateField } from "@/components/food/DateField";
import { FoodSheet } from "@/components/food/FoodSheet";
import { Button } from "@/components/ui/button";
import { useSaveWeighIn, useWeights } from "@/hooks/query/useWeights";
import { parseNumber } from "@/lib/food/amounts";
import { describeTrend } from "@/lib/food/weight";
import { useRef, useState } from "react";
import { toast } from "sonner";

const MIN_KG = 20;
const MAX_KG = 500;
/** Further from the trend than this is more likely a typo than a day's change. */
const SURPRISING_CHANGE = 0.03;

interface WeighInSheetProps {
  today: string;
  /** Weight on the profile, offered before the first weigh-in. */
  profileWeight?: number;
  onClose: () => void;
}

/** One number a day. Opening it on a day that has one edits it. */
export function WeighInSheet({
  today,
  profileWeight,
  onClose,
}: WeighInSheetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { weightOn, latestWeight, trend } = useWeights();
  const save = useSaveWeighIn();
  const [localDate, setLocalDate] = useState(today);
  const [text, setText] = useState(
    String(weightOn(today) ?? latestWeight ?? profileWeight ?? ""),
  );
  const [isConfirming, setIsConfirming] = useState(false);

  const weightKg = Math.round((parseNumber(text) ?? 0) * 10) / 10;
  const isValid = weightKg >= MIN_KG && weightKg <= MAX_KG;
  const distance = trend ? Math.abs(weightKg - trend.kg) : 0;
  const isSurprising = trend !== null && distance > trend.kg * SURPRISING_CHANGE;

  const submit = () => {
    if (!isValid) return;
    if (isSurprising && !isConfirming) return setIsConfirming(true);

    const before = weightOn(localDate);
    save({ localDate, weightKg });
    toast(`Weigh-in saved · ${weightKg.toFixed(1)} kg`, {
      // There is no delete, so a first weigh-in can only be corrected.
      ...(before !== undefined && {
        action: {
          label: "Undo",
          onClick: () => save({ localDate, weightKg: before }),
        },
      }),
    });
    onClose();
  };

  return (
    <FoodSheet
      title="Weigh-in"
      description={
        trend
          ? describeTrend(trend)
          : "Your trend starts with this one. Best first thing in the morning, before eating or drinking."
      }
      onClose={onClose}
      initialFocus={inputRef}
    >
      <AmountField
        label="Weight in kilograms"
        value={text}
        onChange={(value) => {
          setText(value);
          setIsConfirming(false);
        }}
        stepFor={() => 0.1}
        inputRef={inputRef}
        onDone={submit}
        unit={<span className="px-2 text-sm font-extrabold">kg</span>}
      />
      {text !== "" && !isValid && (
        <p className="px-2 text-sm font-medium text-destructive">
          Enter a weight from {MIN_KG} to {MAX_KG} kg.
        </p>
      )}
      <DateField
        value={localDate}
        latest={today}
        onChange={(date) => {
          setLocalDate(date);
          const saved = weightOn(date);
          if (saved !== undefined) setText(String(saved));
        }}
      />
      {isConfirming ? (
        <div role="alert" className="space-y-3">
          <p className="px-2 font-extrabold text-balance">
            That&apos;s {distance.toFixed(1)} kg away from your trend. Save it?
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-14 flex-1 text-base"
              onClick={() => {
                setIsConfirming(false);
                inputRef.current?.focus();
                inputRef.current?.select();
              }}
            >
              Fix
            </Button>
            <Button className="h-14 flex-1 text-base" onClick={submit}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <Button
          className="h-14 text-base"
          disabled={!isValid}
          onClick={submit}
        >
          Save
        </Button>
      )}
      <p className="px-2 text-xs font-medium text-muted-foreground">
        Only you can see your weight.
      </p>
    </FoodSheet>
  );
}
