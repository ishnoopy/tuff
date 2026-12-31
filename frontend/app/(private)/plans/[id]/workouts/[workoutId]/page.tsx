"use client";

// Imports
import BackButton from "@/components/BackButton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ExerciseForm } from "@/components/ExerciseForm";
import ExerciseImage, { exerciseImageUrl } from "@/components/ExerciseImage";
import { CardSkeletons } from "@/components/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  exerciseFormSchema,
  ExerciseFormValues,
  useCreateExercise,
  useDeleteExercise,
  useUpdateExercise,
} from "@/hooks/query/useExercise";
import {
  useGetWorkout,
  useReorderWorkoutExercises,
  useUpdateWorkout,
} from "@/hooks/query/useWorkout";
import { IExercise } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CircleSlash,
  Clock,
  Dumbbell,
  Edit2,
  Loader2,
  MoreVertical,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

// Main Component
export default function WorkoutDetailPage() {
  const { id, workoutId } = useParams<{ id: string; workoutId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const addHref = `/plans/${id}/workouts/${workoutId}/add`;
  // The picker page links here with ?createExercise=<name> to open the create form.
  const createParam = searchParams.get("createExercise");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(createParam !== null);
  const [editingExercise, setEditingExercise] = useState<IExercise | null>(
    null,
  );
  const [exerciseToDelete, setExerciseToDelete] = useState<IExercise | null>(
    null,
  );
  const [editingRestTime, setEditingRestTime] = useState<{
    exerciseId: string;
    currentRestTime: number;
  } | null>(null);
  const [expandedDescriptions, setExpandedDescriptions] = useState<Set<string>>(
    new Set(),
  );

  const exerciseForm = useForm<ExerciseFormValues>({
    resolver: zodResolver(exerciseFormSchema),
    defaultValues: {
      name: createParam ?? "",
      description: "",
      notes: "",
      restTime: 60,
      images: [],
      mechanic: "",
      equipment: "",
      primaryMuscles: [],
      secondaryMuscles: [],
      active: true,
    },
  });

  const {
    data: workoutData,
    isLoading,
    error,
  } = useGetWorkout({
    id: workoutId,
    queryKey: ["workout", id, workoutId],
  });

  const { mutate: createMutation, isPending: isCreatePending } =
    useCreateExercise({
      workoutId: workoutData?.id ?? "",
      planId: id,
      queryKey: ["workout", id, workoutId],
      onSuccess: () => {
        closeDialogs();
      },
      addToWorkout: true,
    });

  const { mutate: updateMutation, isPending: isUpdatePending } =
    useUpdateExercise({
      exerciseId: editingExercise?.id ?? "",
      queryKey: ["workout", id, workoutId],
      onSuccess: () => {
        closeDialogs();
      },
    });

  const { mutate: deleteMutation, isPending: isDeletePending } =
    useDeleteExercise({
      exerciseId: exerciseToDelete?.id ?? "",
      queryKey: ["exercises"], // Only invalidate exercises query, not workout
      enableToast: false, // We'll handle the toast in confirmDeleteExercise
    });

  const { mutate: updateWorkoutMutation, isPending: isUpdatingWorkout } =
    useUpdateWorkout({
      workoutId: workoutData?.id ?? "",
      queryKey: ["workout", id, workoutId],
      enableToast: true,
    });

  const { mutate: reorderMutation, isPending: isReordering } =
    useReorderWorkoutExercises({
      workoutId: workoutData?.id ?? "",
      queryKey: ["workout", id, workoutId],
      enableToast: false,
    });

  // Handlers
  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    if (!workoutData) return;
    const exerciseIds = workoutData.exercises.map((ex) => ex.exercise.id);
    const target = index + direction;
    if (target < 0 || target >= exerciseIds.length) return;
    [exerciseIds[index], exerciseIds[target]] = [
      exerciseIds[target],
      exerciseIds[index],
    ];
    reorderMutation({ exerciseIds });
  };

  const handleAddExercise = (values: ExerciseFormValues) => {
    createMutation(values);
  };

  const handleEditExercise = (values: ExerciseFormValues) => {
    if (!editingExercise) return;
    updateMutation({ ...values });
  };

  const handleDeleteExercise = (exercise: IExercise) => {
    setExerciseToDelete(exercise);
  };

  const handleRemoveExerciseFromWorkout = (exerciseId: string) => {
    if (!workoutData) return;

    const updatedExercises = workoutData.exercises
      .filter((ex) => ex.exercise.id !== exerciseId)
      .map((ex) => ({
        exercise: ex.exercise.id,
        restTime: ex.restTime,
        isActive: ex.isActive,
      }));

    updateWorkoutMutation({
      title: workoutData.title,
      description: workoutData.description,
      exercises: updatedExercises,
    });
  };

  const confirmDeleteExercise = () => {
    if (!exerciseToDelete || !workoutData) return;

    if (exerciseToDelete.userId) {
      // User-owned exercise: first update workout to remove the exercise reference,
      // then delete the exercise
      const updatedExercises = workoutData.exercises
        .filter((ex) => ex.exercise.id !== exerciseToDelete.id)
        .map((ex) => ({
          exercise: ex.exercise.id,
          restTime: ex.restTime,
          isActive: ex.isActive,
        }));

      // First update the workout to remove the exercise reference (silent update)
      updateWorkoutMutation(
        {
          title: workoutData.title,
          description: workoutData.description,
          exercises: updatedExercises,
        },
        {
          onSuccess: () => {
            // After workout is updated, delete the exercise
            deleteMutation(undefined, {
              onSuccess: () => {
                // Invalidate exercises queries to refetch the list
                queryClient.invalidateQueries({
                  queryKey: ["exercises"],
                });
                setExerciseToDelete(null);
              },
              onError: (error) => {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Failed to delete exercise",
                );
                setExerciseToDelete(null);
              },
            });
          },
          onError: (error) => {
            toast.error(
              error instanceof Error
                ? error.message
                : "Failed to remove exercise from workout",
            );
            setExerciseToDelete(null);
          },
        },
      );
    } else {
      // System exercise: only remove from workout
      handleRemoveExerciseFromWorkout(exerciseToDelete.id);
      setExerciseToDelete(null);
    }
  };

  const handleToggleExerciseActive = (
    exerciseId: string,
    currentActiveStatus: boolean,
  ) => {
    if (!workoutData) return;

    const updatedExercises = workoutData.exercises.map((ex) => ({
      exercise: ex.exercise.id,
      restTime: ex.restTime,
      isActive:
        ex.exercise.id === exerciseId ? !currentActiveStatus : ex.isActive,
    }));

    updateWorkoutMutation({
      title: workoutData.title,
      description: workoutData.description,
      exercises: updatedExercises,
    });
  };

  const handleUpdateRestTime = (restTime: number) => {
    if (!workoutData || !editingRestTime) return;

    const updatedExercises = workoutData.exercises.map((ex) => ({
      exercise: ex.exercise.id,
      restTime:
        ex.exercise.id === editingRestTime.exerciseId ? restTime : ex.restTime,
      isActive: ex.isActive,
    }));

    updateWorkoutMutation({
      title: workoutData.title,
      description: workoutData.description,
      exercises: updatedExercises,
    });

    setEditingRestTime(null);
  };

  const openRestTimeDialog = (exerciseId: string, currentRestTime: number) => {
    setEditingRestTime({ exerciseId, currentRestTime });
  };

  const openEditDialog = (exercise: IExercise) => {
    setEditingExercise(exercise);
    exerciseForm.reset({
      name: exercise.name,
      description: exercise.description || "",
      notes: exercise.notes || "",
      restTime: exercise.restTime ?? 60,
      images: exercise.images || [],
      mechanic: exercise.mechanic || "",
      equipment: exercise.equipment || "",
      primaryMuscles: exercise.primaryMuscles || [],
      secondaryMuscles: exercise.secondaryMuscles || [],
      active: exercise.active ?? true,
    });
  };

  const closeDialogs = () => {
    setIsAddDialogOpen(false);
    setEditingExercise(null);
    // Explicitly reset to default values
    exerciseForm.reset({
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
    });
  };

  useEffect(() => {
    if (!workoutData || createParam === null) return;

    router.replace(`/plans/${id}/workouts/${workoutId}`, { scroll: false });
  }, [workoutData, createParam, router, id, workoutId]);

  // Loading State
  if (isLoading) {
    return (
      <div className="min-h-screen pb-nav">
        <div className="mx-auto max-w-2xl space-y-5 p-4">
          <BackButton href={`/plans/${id}`} />
          <Skeleton className="h-9 w-1/2" />
          <CardSkeletons label="Loading this workout" />
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="min-h-screen pb-nav">
        <div className="p-4 max-w-2xl mx-auto">
          <BackButton href={`/plans/${id}`} />
          <PageHeader title="Workout" />
          <ErrorState
            icon={AlertCircle}
            title="Couldn't load this workout"
            description={
              error instanceof Error ? error.message : "Check your connection."
            }
            action={{
              label: "Try again",
              onClick: () =>
                queryClient.invalidateQueries({
                  queryKey: ["workout", id, workoutId],
                }),
            }}
          />
        </div>
      </div>
    );
  }

  // No Workout Found
  if (!workoutData) {
    return (
      <div className="min-h-screen pb-nav">
        <div className="p-4 max-w-2xl mx-auto">
          <BackButton href={`/plans/${id}`} />
          <EmptyState
            icon={AlertCircle}
            title="Workout not found"
            description="This workout doesn't exist or has been deleted"
            action={{
              label: "Back to Plan",
              onClick: () => router.replace(`/plans/${id}`),
            }}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen pb-nav">
      <div className="p-4 max-w-2xl mx-auto space-y-5">
        <BackButton href={`/plans/${id}`} />

        <PageHeader
          title={workoutData.title}
          subtitle={workoutData.description || "Exercises and rest timing"}
          action={
            <Button asChild size="lg" className="gap-2">
              <Link href={addHref}>
                <Plus className="h-4 w-4" />
                Add exercises
              </Link>
            </Button>
          }
        />

        {/* Exercises Section */}
        <div>
          <h2 className="mb-3 text-xl font-black">
            Exercises
            {workoutData.exercises && workoutData.exercises.length > 0 && (
              <span className="ml-2 font-mono text-base font-semibold text-muted-foreground">
                {workoutData.exercises.length}
              </span>
            )}
          </h2>

          {workoutData.exercises && workoutData.exercises.length > 0 ? (
            <motion.div
              variants={container}
              initial="hidden"
              animate="show"
              className="space-y-3"
            >
              {workoutData.exercises.map((exercise, index) => (
                <Card
                  key={exercise.exercise.id}
                  className={`relative overflow-hidden border-border bg-card py-0 ${
                    exercise.isActive ? "" : "opacity-70"
                  }`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="flex items-center justify-center w-9 h-9 rounded-full bg-secondary text-primary text-sm font-black shrink-0">
                        {index + 1}
                      </div>
                      <div className="flex-1 space-y-1.5 min-w-0">
                        <h3 className="text-lg font-black leading-snug text-foreground break-words">
                          {exercise.exercise.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-black text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" aria-hidden />
                            {exercise.restTime
                              ? `${exercise.restTime}s`
                              : "0s"}{" "}
                            rest
                          </span>
                          {!exercise.isActive && (
                            <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-foreground">
                              <CircleSlash className="h-3 w-3" aria-hidden />
                              Skipped
                            </span>
                          )}
                        </div>
                        {exercise.exercise.description && (
                          <div className="space-y-2">
                            <p
                              className={`text-sm font-medium text-muted-foreground leading-relaxed whitespace-pre-wrap ${
                                !expandedDescriptions.has(
                                  exercise.exercise.id,
                                ) && exercise.exercise.description.length > 150
                                  ? "line-clamp-2"
                                  : ""
                              }`}
                            >
                              {exercise.exercise.description}
                            </p>

                            {exercise.exercise.description.length > 150 && (
                              <Button
                                variant={"outline"}
                                size={"sm"}
                                onClick={() => {
                                  const newExpanded = new Set(
                                    expandedDescriptions,
                                  );
                                  if (newExpanded.has(exercise.exercise.id)) {
                                    newExpanded.delete(exercise.exercise.id);
                                  } else {
                                    newExpanded.add(exercise.exercise.id);
                                  }
                                  setExpandedDescriptions(newExpanded);
                                }}
                              >
                                {expandedDescriptions.has(exercise.exercise.id)
                                  ? "Show less"
                                  : "Show more"}
                              </Button>
                            )}
                          </div>
                        )}
                        {/* Built-in exercises only. Hidden behind "Show more" only when there is a long description to expand. */}
                        {(expandedDescriptions.has(exercise.exercise.id) ||
                          (exercise.exercise.description?.length ?? 0) <=
                            150) &&
                          !exercise.exercise.userId &&
                          exercise.exercise.images &&
                          exercise.exercise.images.length > 0 && (
                            <div className="grid max-w-sm grid-cols-3 gap-2 mt-3">
                              {exercise.exercise.images.map(
                                (image, imgIndex) => (
                                  <ExerciseImage
                                    key={imgIndex}
                                    src={exerciseImageUrl(image)}
                                    alt={`${exercise.exercise.name} - ${imgIndex + 1}`}
                                  />
                                ),
                              )}
                            </div>
                          )}
                        {exercise.exercise.notes && (
                          <p className="text-sm text-muted-foreground italic leading-relaxed">
                            {exercise.exercise.notes}
                          </p>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="icon-lg"
                            variant="ghost"
                            className="-mr-2 -mt-1 shrink-0"
                            aria-label={`Actions for ${exercise.exercise.name}`}
                          >
                            <MoreVertical className="size-5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem
                            onClick={() => handleMoveExercise(index, -1)}
                            disabled={index === 0 || isReordering}
                            className="cursor-pointer"
                          >
                            <ArrowUp className="h-4 w-4 mr-2" />
                            Move up
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleMoveExercise(index, 1)}
                            disabled={
                              index === workoutData.exercises.length - 1 ||
                              isReordering
                            }
                            className="cursor-pointer"
                          >
                            <ArrowDown className="h-4 w-4 mr-2" />
                            Move down
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() =>
                              openRestTimeDialog(
                                exercise.exercise.id,
                                exercise.restTime,
                              )
                            }
                            className="cursor-pointer"
                          >
                            <Clock className="h-4 w-4 mr-2" />
                            Edit Rest Time
                          </DropdownMenuItem>
                          {exercise.exercise.userId ? (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  openEditDialog(exercise.exercise)
                                }
                                className="cursor-pointer"
                              >
                                <Edit2 className="h-4 w-4 mr-2" />
                                Edit Exercise
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  handleDeleteExercise(exercise.exercise)
                                }
                                disabled={isDeletePending || isUpdatingWorkout}
                                variant="destructive"
                                className="cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete Exercise
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  handleDeleteExercise(exercise.exercise)
                                }
                                disabled={isUpdatingWorkout}
                                variant="destructive"
                                className="cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Remove from Workout
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() =>
                              handleToggleExerciseActive(
                                exercise.exercise.id,
                                exercise.isActive,
                              )
                            }
                            disabled={isUpdatingWorkout}
                            className="cursor-pointer"
                          >
                            <CircleSlash className="h-4 w-4 mr-2" />
                            {exercise.isActive
                              ? "Skip in this workout"
                              : "Include in workout"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </motion.div>
          ) : (
            <EmptyState
              icon={Dumbbell}
              title="No exercises yet"
              description="Pick from the library or make your own."
              action={{
                label: "Add exercises",
                onClick: () => router.push(addHref),
              }}
            />
          )}
        </div>

        {/* Add/Edit Exercise Dialog */}
        <Dialog open={isAddDialogOpen || !!editingExercise} modal={false}>
          <DialogContent
            className="max-w-2xl max-h-[90dvh] overflow-y-auto"
            onCloseClick={closeDialogs}
            onEscapeKeyDown={() => {
              closeDialogs();
            }}
            forceShowOverlay={true}
          >
            <DialogHeader>
              <DialogTitle className="text-2xl">
                {editingExercise ? "Edit exercise" : "Create exercise"}
              </DialogTitle>
              <DialogDescription>
                {editingExercise
                  ? "Update the exercise details below"
                  : "It's saved to your library and added to this workout."}
              </DialogDescription>
            </DialogHeader>

            {editingExercise ? (
              // Edit Exercise Form
              <Form {...exerciseForm}>
                <form
                  onSubmit={exerciseForm.handleSubmit(handleEditExercise)}
                  className="space-y-6"
                >
                  <FormField
                    control={exerciseForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exercise Name *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Bench Press"
                            className="h-12 "
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={exerciseForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes (optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Any additional notes (form cues, tips, etc.)"
                            className=""
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={exerciseForm.control}
                    name="restTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Rest Time (seconds) *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., 120"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={1}
                            className="h-12  text-center font-semibold w-24"
                            {...field}
                            value={field.value || ""}
                            onChange={(e) => {
                              field.onChange(Number(e.target.value));
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex gap-3 justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={closeDialogs}
                      className=""
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={isUpdatePending}
                      className=" gap-2"
                    >
                      {isUpdatePending && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      Update Exercise
                    </Button>
                  </div>
                </form>
              </Form>
            ) : (
              <ExerciseForm
                form={exerciseForm}
                onSubmit={handleAddExercise}
                onCancel={closeDialogs}
                isPending={isCreatePending}
              />
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog
          open={!!exerciseToDelete}
          onOpenChange={() => setExerciseToDelete(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {exerciseToDelete?.userId
                  ? "Delete Exercise"
                  : "Remove Exercise"}
              </DialogTitle>
              <DialogDescription>
                {exerciseToDelete?.userId ? (
                  <>
                    This removes the exercise from this workout and from your
                    library. Other workouts and past logs that use it keep it.
                  </>
                ) : (
                  <>
                    This will remove the exercise from this workout only. The
                    exercise will still be available in your exercise library.
                  </>
                )}
              </DialogDescription>
            </DialogHeader>
            {exerciseToDelete && (
              <div className="border border-border/50 p-4 space-y-2">
                <p className="font-semibold">{exerciseToDelete.name}</p>
                {exerciseToDelete.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {exerciseToDelete.description}
                  </p>
                )}
              </div>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setExerciseToDelete(null)}
                disabled={isDeletePending || isUpdatingWorkout}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={confirmDeleteExercise}
                disabled={isDeletePending || isUpdatingWorkout}
              >
                {isDeletePending || isUpdatingWorkout ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    {exerciseToDelete?.userId ? "Deleting..." : "Removing..."}
                  </>
                ) : exerciseToDelete?.userId ? (
                  "Delete Exercise"
                ) : (
                  "Remove from Workout"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Rest Time Dialog */}
        <Dialog
          open={!!editingRestTime}
          onOpenChange={() => setEditingRestTime(null)}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Rest Time</DialogTitle>
              <DialogDescription>
                Update the rest time for this exercise in seconds.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label
                  htmlFor="restTime"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Rest Time (seconds)
                </label>
                <Input
                  id="restTime"
                  type="number"
                  inputMode="numeric"
                  enterKeyHint="done"
                  min={0}
                  step={1}
                  defaultValue={editingRestTime?.currentRestTime ?? 0}
                  className="h-12  text-center font-semibold"
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      e.currentTarget.value.trim() !== ""
                    ) {
                      handleUpdateRestTime(
                        Math.max(0, Number(e.currentTarget.value)),
                      );
                    }
                  }}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setEditingRestTime(null)}
                disabled={isUpdatingWorkout}
                className=""
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const input = document.getElementById(
                    "restTime",
                  ) as HTMLInputElement;
                  if (!input || input.value.trim() === "") {
                    toast.error("Enter a rest time in seconds");
                    return;
                  }
                  handleUpdateRestTime(Math.max(0, Number(input.value)));
                }}
                disabled={isUpdatingWorkout}
                className=" gap-2"
              >
                {isUpdatingWorkout && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Update
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
