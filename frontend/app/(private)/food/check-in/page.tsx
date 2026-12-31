"use client";

import { CheckInReview } from "@/components/food/CheckInReview";
import { FormHeader } from "@/components/food/FormHeader";
import { WeightTrend } from "@/components/food/WeightTrend";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCheckIn } from "@/hooks/query/useCheckIn";
import { useWeights } from "@/hooks/query/useWeights";
import { useNow } from "@/hooks/useNow";

export default function CheckInPage() {
  const clock = useNow();
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-12">
      <FormHeader title="Weekly check-in" />
      {clock ? <CheckInScreen today={clock.today} /> : <CheckInSkeleton />}
    </div>
  );
}

function CheckInScreen({ today }: { today: string }) {
  const { data: checkIn, isPending, isError, fetchStatus, refetch } =
    useCheckIn(today);
  const weights = useWeights();
  // With no signal the query waits instead of failing.
  const isOffline = isPending && fetchStatus === "paused";

  return (
    <>
      {checkIn ? (
        <CheckInReview checkIn={checkIn} today={today} />
      ) : isError || isOffline ? (
        <div className="space-y-3 rounded-[28px] border border-border bg-card p-4">
          <p className="font-extrabold text-balance">
            Check-in needs a connection. Your targets are unchanged.
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : isPending ? (
        <CheckInSkeleton />
      ) : (
        <p className="rounded-[28px] bg-secondary p-5 font-extrabold text-balance text-secondary-foreground">
          Your check-in arrives on a Monday, after a week of weigh-ins and
          logging.
        </p>
      )}
      {!weights.isPending && (
        <WeightTrend entries={weights.entries} trend={weights.trend} />
      )}
    </>
  );
}

function CheckInSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading your check-in</span>
      <Skeleton className="h-32 rounded-[28px]" />
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-28 rounded-[28px]" />
        <Skeleton className="h-28 rounded-[28px]" />
      </div>
      <Skeleton className="h-56 rounded-[28px]" />
    </div>
  );
}
