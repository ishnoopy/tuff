import { Skeleton } from "@/components/ui/skeleton";

interface CardSkeletonsProps {
  /** Read out to screen readers, such as "Loading your plans". */
  label: string;
  className?: string;
}

/** Three stacked cards, for a list that is still loading. */
export function CardSkeletons({ label, className = "h-36" }: CardSkeletonsProps) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      <Skeleton className={className} />
      <Skeleton className={className} />
      <Skeleton className={className} />
    </div>
  );
}

/** A title and cards, for a screen that has not opened yet. */
export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4">
      <Skeleton className="h-9 w-40" />
      <CardSkeletons label="Loading" />
    </div>
  );
}
