import { ErrorState } from "@/components/ErrorState";
import {
  ExerciseFilters,
  ExerciseSkeletonRows,
  ExerciseThumb,
  exerciseMeta,
  useExerciseSearch,
} from "@/components/ExerciseBrowser";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IExercise } from "@/types";
import { AlertCircle, Loader2 } from "lucide-react";

interface SwapExerciseDialogProps {
  /** The exercise being replaced. */
  current: IExercise;
  /** Exercises already in this session; picking one would log it twice. */
  takenIds: Set<string>;
  onSwap: (exercise: IExercise) => void;
}

/**
 * Picker for a one-session stand-in. Opens on the current exercise's main
 * muscle, since a swap is nearly always for the same body part.
 */
export default function SwapExerciseDialog({
  current,
  takenIds,
  onSwap,
}: SwapExerciseDialogProps) {
  const browser = useExerciseSearch("swap", current.primaryMuscles?.[0]);
  const {
    sentinelRef,
    exercises,
    isLoading,
    error,
    refetch,
    isFetchingNextPage,
  } = browser;

  // Exercises already in the session are not choices: picking one would log it twice.
  const choices = exercises.filter((exercise) => !takenIds.has(exercise.id));

  return (
    <DialogContent
      className="flex max-h-[90dvh] flex-col gap-3 p-4 sm:max-w-lg"
      // Focusing the search box would raise the phone keyboard over the list the lifter came to pick from.
      onOpenAutoFocus={(event) => event.preventDefault()}
    >
      <DialogHeader className="text-left">
        <DialogTitle className="pr-8 text-xl font-black leading-tight">
          Swap {current.name}
        </DialogTitle>
        <DialogDescription>
          For this session only. Your workout stays as it is.
        </DialogDescription>
      </DialogHeader>

      {/* shrink-0: in this height-capped column the chip row would otherwise be squeezed and clipped. */}
      <div className="shrink-0 space-y-3">
        <ExerciseFilters {...browser} />
      </div>

      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4">
        {isLoading ? (
          <ExerciseSkeletonRows />
        ) : error ? (
          <ErrorState
            icon={AlertCircle}
            title="Couldn't load exercises"
            description={
              error instanceof Error ? error.message : "Check your connection."
            }
            action={{ label: "Try again", onClick: () => refetch() }}
          />
        ) : (
          <>
            <ul className="space-y-2">
              {choices.map((exercise) => {
                return (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      onClick={() => onSwap(exercise)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-border bg-card p-1.5 pr-3 text-left outline-none transition-colors duration-150 hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/60 active:bg-muted"
                    >
                      <ExerciseThumb
                        exercise={exercise}
                        sizes="56px"
                        className="size-14"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-base font-black leading-snug">
                          {exercise.name}
                        </span>
                        <span className="mt-0.5 block truncate text-sm font-medium capitalize text-muted-foreground">
                          {exerciseMeta(exercise) || "Custom"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {choices.length === 0 && (
              <p className="py-8 text-center text-sm font-medium text-muted-foreground">
                Nothing matches. Try a shorter name or another muscle.
              </p>
            )}

            <div ref={sentinelRef} aria-hidden className="h-px" />
            {isFetchingNextPage && (
              <p className="flex items-center justify-center gap-2 py-4 text-sm font-medium text-muted-foreground">
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden
                />
                Loading more…
              </p>
            )}
          </>
        )}
      </div>
    </DialogContent>
  );
}
