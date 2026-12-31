"use client";

import { ErrorState } from "@/components/ErrorState";
import { SetupForm } from "@/components/food/SetupForm";
import { FormHeader } from "@/components/food/FormHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useNutritionSetup } from "@/hooks/query/useNutritionSetup";

export default function TargetsPage() {
  const { data: setup, isError, refetch } = useNutritionSetup();

  if (setup) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-12">
        <SetupForm setup={setup} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-12">
      <FormHeader title="Targets" />
      {isError ? (
        <ErrorState
          title="Couldn't load your targets"
          description="Check your connection and try again."
          action={{ label: "Try again", onClick: () => void refetch() }}
        />
      ) : (
        <div aria-busy="true" className="space-y-4">
          <span className="sr-only">Loading your targets</span>
          <Skeleton className="h-36 rounded-[28px]" />
          <Skeleton className="h-11 rounded-full" />
          <Skeleton className="h-11 rounded-full" />
          <Skeleton className="h-64 rounded-[28px]" />
        </div>
      )}
    </div>
  );
}
