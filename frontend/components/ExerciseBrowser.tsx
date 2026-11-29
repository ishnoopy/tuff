"use client";

import {
  exerciseImageClass,
  exerciseImageUrl,
} from "@/components/ExerciseImage";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useGetExercises } from "@/hooks/query/useExercise";
import { cn } from "@/lib/utils";
import { IExercise } from "@/types";
import { Dumbbell, Search, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

export const MUSCLES = [
  "Chest",
  "Back",
  "Lats",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Core",
  "Quads",
  "Hamstrings",
  "Glutes",
  "Calves",
  "Forearms",
  "Mobility",
];

export const exerciseMeta = (exercise: IExercise) =>
  [exercise.equipment, exercise.primaryMuscles?.[0]]
    .filter(Boolean)
    .join(" · ");

export function ExerciseThumb({
  exercise,
  className,
  sizes,
}: {
  exercise: IExercise;
  className?: string;
  sizes: string;
}) {
  const image = !exercise.userId ? exercise.images?.[0] : undefined;

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-card",
        className,
      )}
    >
      {image ? (
        <Image
          src={exerciseImageUrl(image)}
          alt=""
          fill
          sizes={sizes}
          className={cn("object-contain p-1", exerciseImageClass(image))}
        />
      ) : (
        <Dumbbell className="size-6 text-muted-foreground" aria-hidden />
      )}
    </span>
  );
}

export function ExerciseSkeletonRows() {
  return (
    <ul aria-hidden className="space-y-2">
      {Array.from({ length: 8 }, (_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-2.5"
        >
          <span className="size-[72px] shrink-0 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="block h-3 w-1/3 animate-pulse rounded bg-muted/70 motion-reduce:animate-none" />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Search, muscle filter and infinite paging over the exercise library.
 * `scope` keeps each screen's cache separate.
 */
export function useExerciseSearch(scope: string, initialMuscle = "") {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  // An unknown muscle would filter with no chip lit, so it falls back to All.
  const [muscle, setMuscle] = useState(
    () =>
      MUSCLES.find(
        (name) => name.toLowerCase() === initialMuscle.toLowerCase(),
      ) ?? "",
  );
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useGetExercises({
    search: debouncedSearch,
    muscle: muscle.toLowerCase(),
    limit: 30,
    queryKey: ["exercises", scope, debouncedSearch, muscle],
  });
  const { data: pages, hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const exercises = useMemo(
    () => pages?.pages.flatMap((page) => page.data) ?? [],
    [pages],
  );

  // Loads the next page when the sentinel below the list scrolls into view.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "400px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    search,
    setSearch,
    debouncedSearch,
    muscle,
    setMuscle,
    sentinelRef,
    exercises,
    total: pages?.pages[0]?.pagination?.total ?? exercises.length,
    isFiltered: debouncedSearch.length > 0 || muscle.length > 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    hasNextPage,
    isFetchingNextPage,
  };
}

type ExerciseSearch = ReturnType<typeof useExerciseSearch>;

/** Search box and muscle chips. Chips bleed to the screen edge, so the parent needs `px-4`. */
export function ExerciseFilters({
  search,
  setSearch,
  muscle,
  setMuscle,
}: Pick<ExerciseSearch, "search" | "setSearch" | "muscle" | "setMuscle">) {
  return (
    <>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search exercises"
          placeholder="Search exercises"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-12 pl-12 pr-12 placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearch("")}
            className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Filter by muscle"
        className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4"
      >
        {["", ...MUSCLES].map((name) => {
          const active = muscle === name;
          return (
            <button
              key={name || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => setMuscle(name)}
              className={cn(
                "h-11 shrink-0 cursor-pointer rounded-full border px-4 text-sm font-extrabold outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                active
                  ? "border-secondary bg-secondary text-secondary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              {name || "All"}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Live count line above the results, e.g. `12 exercises matching "press" for chest`. */
export function ExerciseResultCount({
  isLoading,
  error,
  total,
  debouncedSearch,
  muscle,
}: Pick<
  ExerciseSearch,
  "isLoading" | "error" | "total" | "debouncedSearch" | "muscle"
>) {
  return (
    <p
      aria-live="polite"
      className="mb-3 text-sm font-medium text-muted-foreground"
    >
      {isLoading
        ? "Loading exercises…"
        : error
          ? ""
          : `${total} ${total === 1 ? "exercise" : "exercises"}${
              debouncedSearch ? ` matching “${debouncedSearch}”` : ""
            }${muscle ? ` for ${muscle.toLowerCase()}` : ""}`}
    </p>
  );
}

/** Body of the exercise preview dialog: title, movement frames, description, secondary muscles. */
export function ExerciseDetails({ exercise }: { exercise: IExercise }) {
  const images = !exercise.userId ? (exercise.images ?? []) : [];

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="pr-8 text-2xl font-black leading-tight">
          {exercise.name}
        </DialogTitle>
        <DialogDescription className="capitalize">
          {exerciseMeta(exercise) || "Custom exercise"}
        </DialogDescription>
      </DialogHeader>

      {images.length > 0 && (
        <div>
          <ol
            aria-label="Movement, start to finish"
            className="grid grid-cols-3 gap-2"
          >
            {images.map((image, i) => (
              <li
                key={image}
                className="relative aspect-square overflow-hidden rounded-xl border border-border bg-card"
              >
                <Image
                  src={exerciseImageUrl(image)}
                  alt={`${exercise.name}, position ${i + 1} of ${images.length}`}
                  fill
                  sizes="(max-width: 640px) 30vw, 160px"
                  className={cn(
                    "object-contain p-1.5",
                    exerciseImageClass(image),
                  )}
                />
                <span className="absolute left-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-secondary font-mono text-[11px] font-semibold text-secondary-foreground">
                  {i + 1}
                </span>
              </li>
            ))}
          </ol>
          {exerciseImageClass(images[0]) && (
            <p className="mt-2 text-xs text-muted-foreground">
              Illustrations:{" "}
              <a
                href="https://bryllim.com"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Bryl Lim
              </a>
              , CC BY-SA 4.0
            </p>
          )}
        </div>
      )}

      {exercise.description && (
        <p className="max-w-[65ch] text-sm font-medium leading-relaxed text-foreground/85">
          {exercise.description}
        </p>
      )}

      {(exercise.secondaryMuscles?.length ?? 0) > 0 && (
        <p className="text-sm font-medium text-muted-foreground">
          Also works{" "}
          <span className="capitalize text-foreground">
            {exercise.secondaryMuscles!.join(", ")}
          </span>
        </p>
      )}
    </>
  );
}
