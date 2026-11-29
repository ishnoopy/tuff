"use client";

import { ErrorState } from "@/components/ErrorState";
import {
  ExerciseDetails,
  ExerciseFilters,
  ExerciseResultCount,
  ExerciseSkeletonRows,
  ExerciseThumb,
  exerciseMeta,
  useExerciseSearch,
} from "@/components/ExerciseBrowser";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAddExistingExercises } from "@/hooks/query/useExercise";
import { useGetWorkout } from "@/hooks/query/useWorkout";
import { cn } from "@/lib/utils";
import { IExercise } from "@/types";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Maximize2,
  PencilLine,
  Plus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const REST_OPTIONS = [30, 45, 60, 90, 120, 180, 240];

export default function AddExercisesPage() {
  const { id, workoutId } = useParams<{ id: string; workoutId: string }>();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const workoutHref = `/plans/${id}/workouts/${workoutId}`;

  const [selected, setSelected] = useState<IExercise[]>([]);
  const [restTime, setRestTime] = useState(60);
  const [preview, setPreview] = useState<IExercise | null>(null);

  const { data: workout } = useGetWorkout({
    id: workoutId,
    queryKey: ["workout", id, workoutId],
  });

  const browser = useExerciseSearch("picker");
  const {
    search,
    setSearch,
    setMuscle,
    sentinelRef,
    exercises,
    isFiltered,
    isLoading,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
  } = browser;

  const inWorkout = useMemo(
    () => new Set(workout?.exercises.map((ex) => ex.exercise.id) ?? []),
    [workout],
  );

  const { mutate: addExercises, isPending: isAdding } = useAddExistingExercises(
    {
      workoutId,
      queryKey: ["workout", id, workoutId],
      onSuccess: () => router.replace(workoutHref),
    },
  );

  const selectedIndex = (exerciseId: string) =>
    selected.findIndex((ex) => ex.id === exerciseId);

  const toggle = (exercise: IExercise) => {
    setSelected((current) =>
      current.some((ex) => ex.id === exercise.id)
        ? current.filter((ex) => ex.id !== exercise.id)
        : [...current, exercise],
    );
  };

  const createHref = `${workoutHref}?createExercise=${encodeURIComponent(search.trim())}`;
  const previewIndex = preview ? selectedIndex(preview.id) : -1;

  return (
    <div
      className={cn("min-h-screen", selected.length > 0 ? "pb-52" : "pb-10")}
    >
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto max-w-2xl space-y-3 px-4 pt-4 pb-3">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="icon-lg">
              <Link href={workoutHref} aria-label="Back to workout">
                <ArrowLeft />
              </Link>
            </Button>
            <div className="min-w-0">
              <h1 className="text-2xl font-black leading-tight">
                Add exercises
              </h1>
              <p className="truncate text-sm font-medium text-muted-foreground">
                {workout ? `to ${workout.title}` : " "}
              </p>
            </div>
          </div>

          <ExerciseFilters {...browser} />
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4">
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
                const index = selectedIndex(exercise.id);
                const isSelected = index !== -1;
                const isInWorkout = inWorkout.has(exercise.id);
                const meta = exerciseMeta(exercise);

                return (
                  <li
                    key={exercise.id}
                    className={cn(
                      "flex items-stretch gap-1 rounded-2xl border bg-card p-1.5 transition-colors duration-150",
                      isSelected
                        ? "border-foreground bg-primary/25"
                        : "border-border",
                      isInWorkout && "opacity-60",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setPreview(exercise)}
                      aria-label={`Preview ${exercise.name}`}
                      className="group relative cursor-pointer rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60"
                    >
                      <ExerciseThumb
                        exercise={exercise}
                        sizes="72px"
                        className="size-[72px]"
                      />
                      <span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                        <Maximize2 className="size-3" aria-hidden />
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isInWorkout}
                      aria-pressed={isSelected}
                      onClick={() => toggle(exercise)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-2 text-left outline-none transition-transform duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/60 active:scale-[0.99] disabled:cursor-default disabled:active:scale-100"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-base font-black leading-snug">
                          {exercise.name}
                        </span>
                        <span className="mt-0.5 block truncate text-sm font-medium capitalize text-muted-foreground">
                          {isInWorkout
                            ? "Already in this workout"
                            : exercise.userId
                              ? ["Custom", meta].filter(Boolean).join(" · ")
                              : meta}
                        </span>
                      </span>

                      {isInWorkout ? (
                        <Check
                          className="size-5 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                      ) : (
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-mono text-sm font-semibold transition-colors duration-150",
                            isSelected
                              ? "border-secondary bg-secondary text-primary"
                              : "border-muted-foreground/50 text-foreground",
                          )}
                        >
                          {isSelected ? index + 1 : <Plus className="size-4" />}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            {exercises.length === 0 && (
              <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
                <h2 className="text-xl font-black">No exercises found</h2>
                <p className="mx-auto mt-1 max-w-xs text-sm font-medium text-muted-foreground">
                  {isFiltered
                    ? "Try a shorter name or a different muscle, or make your own."
                    : "The library is empty. Make your own to get started."}
                </p>
                {isFiltered && (
                  <Button
                    variant="outline"
                    size="lg"
                    className="mt-4"
                    onClick={() => {
                      setSearch("");
                      setMuscle("");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            )}

            <div ref={sentinelRef} aria-hidden className="h-px" />
            {isFetchingNextPage && (
              <p className="flex items-center justify-center gap-2 py-4 text-sm font-medium text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Loading more…
              </p>
            )}

            {!hasNextPage && (
              <Link
                href={createHref}
                className="mt-4 flex min-h-16 items-center gap-3 rounded-2xl border border-dashed border-muted-foreground/60 px-4 py-3 outline-none transition-colors duration-150 hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/60"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                  <PencilLine className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-black">
                    {search.trim()
                      ? `Create “${search.trim()}”`
                      : "Create a custom exercise"}
                  </span>
                  <span className="block text-sm font-medium text-muted-foreground">
                    Not in the library? Add your own.
                  </span>
                </span>
              </Link>
            )}
          </>
        )}
      </main>

      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { y: 120, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3"
          >
            <section
              aria-label="Selected exercises"
              className="mx-auto max-w-2xl space-y-3 rounded-3xl bg-sidebar p-3 text-sidebar-foreground shadow-lg"
            >
              <div className="flex items-center gap-2">
                <ul
                  aria-label="Selected, in the order they will be added"
                  className="scrollbar-none flex min-w-0 flex-1 gap-2 overflow-x-auto"
                >
                  {selected.map((exercise, i) => (
                    <li key={exercise.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => toggle(exercise)}
                        aria-label={`Remove ${exercise.name}`}
                        className="flex h-11 max-w-44 cursor-pointer items-center gap-2 rounded-full bg-sidebar-accent pl-3 pr-2 text-sm font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/60"
                      >
                        <span className="font-mono text-xs font-semibold text-sidebar-primary">
                          {i + 1}
                        </span>
                        <span className="truncate">{exercise.name}</span>
                        <X className="size-4 shrink-0 opacity-80" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                {selected.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelected([])}
                    className="h-11 shrink-0 cursor-pointer rounded-full px-3 text-sm font-bold text-sidebar-foreground/85 underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/60"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Select
                  value={String(restTime)}
                  onValueChange={(value) => setRestTime(Number(value))}
                >
                  <SelectTrigger
                    aria-label="Rest time between sets"
                    className="h-12! shrink-0 gap-1.5 rounded-full border-sidebar-accent bg-sidebar-accent px-4 font-bold text-sidebar-foreground [&_svg]:text-sidebar-foreground!"
                  >
                    <span className="text-sidebar-foreground/75">Rest</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REST_OPTIONS.map((seconds) => (
                      <SelectItem key={seconds} value={String(seconds)}>
                        {seconds}s
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  size="lg"
                  className="h-12 flex-1 text-base"
                  disabled={isAdding}
                  onClick={() =>
                    addExercises({
                      exerciseIds: selected.map((ex) => ex.id),
                      restTime,
                    })
                  }
                >
                  {isAdding ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    <Plus aria-hidden />
                  )}
                  {isAdding
                    ? "Adding…"
                    : `Add ${selected.length} ${selected.length === 1 ? "exercise" : "exercises"}`}
                </Button>
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog
        open={!!preview}
        onOpenChange={(open) => !open && setPreview(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          {preview && (
            <>
              <ExerciseDetails exercise={preview} />

              {inWorkout.has(preview.id) ? (
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Check className="size-4" aria-hidden />
                  Already in this workout
                </p>
              ) : (
                <Button
                  size="lg"
                  variant={previewIndex === -1 ? "default" : "outline"}
                  className="h-12 w-full text-base"
                  onClick={() => {
                    toggle(preview);
                    setPreview(null);
                  }}
                >
                  {previewIndex === -1 ? (
                    <>
                      <Plus aria-hidden />
                      Select exercise
                    </>
                  ) : (
                    <>
                      <X aria-hidden />
                      Remove from selection
                    </>
                  )}
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
