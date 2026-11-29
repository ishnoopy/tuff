import { ErrorState } from "@/components/ErrorState";
import {
  ExerciseFilters,
  ExerciseResultCount,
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

  return (
    <DialogContent className="flex max-h-[90dvh] flex-col gap-3 p-4 sm:max-w-lg">
      <DialogHeader className="text-left">
        <DialogTitle className="pr-8 text-xl font-black leading-tight">
          Swap {current.name}
        </DialogTitle>
        <DialogDescription>
          For this session only. Your workout stays as it is.
        </DialogDescription>
      </DialogHeader>

      <ExerciseFilters {...browser} />

      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4">
        <ExerciseResultCount {...browser} />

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
              {exercises.map((exercise) => {
                const isTaken = takenIds.has(exercise.id);

                return (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      disabled={isTaken}
                      onClick={() => onSwap(exercise)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-border bg-card p-1.5 pr-3 text-left outline-none transition-colors duration-150 hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/60 active:bg-muted disabled:cursor-default disabled:opacity-60 disabled:hover:bg-card"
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
                          {isTaken
                            ? "Already in this session"
                            : exerciseMeta(exercise) || "Custom"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {exercises.length === 0 && (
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
