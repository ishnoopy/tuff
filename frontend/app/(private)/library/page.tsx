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
import { ExerciseForm } from "@/components/ExerciseForm";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  exerciseFormSchema,
  ExerciseFormValues,
  useCreateExercise,
  useDeleteExercise,
  useUpdateExercise,
} from "@/hooks/query/useExercise";
import { IExercise } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

const emptyExercise: ExerciseFormValues = {
  name: "",
  description: "",
  notes: "",
  restTime: 60,
  images: [],
  mechanic: "",
  equipment: "",
  primaryMuscles: [],
  secondaryMuscles: [],
  active: true,
};

export default function LibraryPage() {
  const browser = useExerciseSearch("library");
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

  const [preview, setPreview] = useState<IExercise | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<IExercise | null>(null);
  const [toDelete, setToDelete] = useState<IExercise | null>(null);

  const form = useForm<ExerciseFormValues>({
    resolver: zodResolver(exerciseFormSchema),
    defaultValues: emptyExercise,
  });

  const closeForm = () => {
    setIsCreateOpen(false);
    setEditing(null);
    form.reset(emptyExercise);
  };

  const { mutate: createExercise, isPending: isCreating } = useCreateExercise({
    queryKey: ["exercises"],
    onSuccess: closeForm,
  });

  const { mutate: updateExercise, isPending: isUpdating } = useUpdateExercise({
    exerciseId: editing?.id ?? "",
    queryKey: ["exercises"],
    onSuccess: closeForm,
  });

  const { mutate: deleteExercise, isPending: isDeleting } = useDeleteExercise({
    exerciseId: toDelete?.id ?? "",
    queryKey: ["exercises"],
    enableToast: false,
    onSuccess: () => {
      toast.success("Removed from your library");
      setToDelete(null);
    },
    onError: (error) =>
      toast.error(error.message || "Couldn't remove that exercise"),
  });

  /** Opens the create form, carrying over whatever the lifter just searched for. */
  const openCreate = () => {
    form.reset({ ...emptyExercise, name: search.trim() });
    setIsCreateOpen(true);
  };

  const openEdit = (exercise: IExercise) => {
    form.reset({
      ...emptyExercise,
      name: exercise.name,
      description: exercise.description ?? "",
      notes: exercise.notes ?? "",
      restTime: exercise.restTime ?? 60,
      mechanic: exercise.mechanic ?? "",
      equipment: exercise.equipment ?? "",
      primaryMuscles: exercise.primaryMuscles ?? [],
      secondaryMuscles: exercise.secondaryMuscles ?? [],
    });
    setPreview(null);
    setEditing(exercise);
  };

  return (
    <div className="min-h-screen pb-nav">
      <div className="mx-auto max-w-2xl px-4 pt-4">
        <PageHeader
          title="Library"
          subtitle="Every exercise you can train, plus the ones you make."
          action={
            <Button size="lg" onClick={openCreate}>
              <Plus aria-hidden />
              New
            </Button>
          }
          className="mb-4"
        />
      </div>

      <div className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto max-w-2xl space-y-3 px-4 py-3">
          <ExerciseFilters {...browser} />
        </div>
      </div>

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
                const meta = exerciseMeta(exercise);

                return (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      onClick={() => setPreview(exercise)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-border bg-card p-1.5 pr-3 text-left outline-none transition-colors duration-150 hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/60 active:bg-muted"
                    >
                      <ExerciseThumb
                        exercise={exercise}
                        sizes="72px"
                        className="size-[72px]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-base font-black leading-snug">
                          {exercise.name}
                        </span>
                        <span className="mt-0.5 block truncate text-sm font-medium capitalize text-muted-foreground">
                          {exercise.userId
                            ? ["Custom", meta].filter(Boolean).join(" · ")
                            : meta}
                        </span>
                      </span>
                      <ChevronRight
                        className="size-5 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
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
                    ? "Try a shorter name or a different muscle, or add it yourself."
                    : "The library is empty. Add your first exercise to get started."}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {isFiltered && (
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setSearch("");
                        setMuscle("");
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                  <Button size="lg" onClick={openCreate}>
                    <Plus aria-hidden />
                    {search.trim() ? `Create “${search.trim()}”` : "Create one"}
                  </Button>
                </div>
              </div>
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
            {!hasNextPage && exercises.length > 0 && (
              <p className="py-6 text-center text-sm font-medium text-muted-foreground">
                That&apos;s the whole library.{" "}
                <button
                  type="button"
                  onClick={openCreate}
                  className="hit-slop cursor-pointer font-black text-foreground underline underline-offset-4"
                >
                  Add your own
                </button>
              </p>
            )}
          </>
        )}
      </main>

      <Dialog
        open={!!preview}
        onOpenChange={(open) => !open && setPreview(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          {preview && (
            <>
              <ExerciseDetails exercise={preview} />
              {preview.userId && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    className="flex-1"
                    onClick={() => openEdit(preview)}
                  >
                    <Pencil aria-hidden />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="flex-1 hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      setToDelete(preview);
                      setPreview(null);
                    }}
                  >
                    <Trash2 aria-hidden />
                    Remove
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Non-modal like the workout page's form, so the Select menus inside it stay usable. */}
      <Dialog open={isCreateOpen || !!editing} modal={false}>
        <DialogContent
          className="max-h-[90dvh] max-w-2xl overflow-y-auto"
          onCloseClick={closeForm}
          onEscapeKeyDown={closeForm}
          forceShowOverlay={true}
        >
          <DialogHeader>
            <DialogTitle className="text-2xl">
              {editing ? "Edit exercise" : "Create exercise"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Changes show up in every workout that uses it."
                : "It's saved to your library, ready to add to any workout."}
            </DialogDescription>
          </DialogHeader>
          <ExerciseForm
            form={form}
            onSubmit={(values) =>
              editing ? updateExercise(values) : createExercise(values)
            }
            onCancel={closeForm}
            isPending={isCreating || isUpdating}
            submitLabel={editing ? "Save changes" : "Create Exercise"}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {toDelete?.name}?</DialogTitle>
            <DialogDescription>
              It leaves your library. Workouts and past logs that already use it
              keep it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setToDelete(null)}
              disabled={isDeleting}
            >
              Keep it
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteExercise()}
              disabled={isDeleting}
            >
              {isDeleting && (
                <Loader2
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden
                />
              )}
              {isDeleting ? "Removing…" : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
