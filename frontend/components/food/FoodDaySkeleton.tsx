import { Skeleton } from "@/components/ui/skeleton";

// Shown only when nothing is stored on the device yet.

export function DaySummarySkeleton() {
  return (
    <div aria-busy="true" className="grid grid-cols-2 gap-2">
      <span className="sr-only">Loading totals</span>
      <Skeleton className="h-24 rounded-[28px] bg-secondary/90" />
      <Skeleton className="h-24 rounded-[28px] bg-secondary/90" />
    </div>
  );
}

export function DayLogSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading your day</span>
      <Skeleton className="h-80 rounded-[28px]" />
      <Skeleton className="h-12 rounded-full" />
      <Skeleton className="h-12 rounded-full" />
    </div>
  );
}
