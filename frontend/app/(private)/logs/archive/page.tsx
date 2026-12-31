"use client";

import BackButton from "@/components/BackButton";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { WorkoutSessions } from "@/components/WorkoutSessions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGetWorkoutSessions } from "@/hooks/query/useWorkoutSession";
import { api } from "@/lib/api";
import { groupLogsIntoSessions } from "@/lib/workoutSession";
import { ILog } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DumbbellIcon,
  Loader2Icon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface LogsResponse {
  success: boolean;
  data: ILog[];
  pagination: PaginationInfo | null;
}

// Pages are cut by log count, so a large page keeps most sessions whole.
const PAGE_SIZE = 50;

const fetchLogs = async (page: number) => {
  return api.get<LogsResponse>(
    `/api/logs?page=${page}&limit=${PAGE_SIZE}&sort_by=created_at&sort_order=desc`,
  );
};

const deleteLog = async (logId: string) => {
  return api.delete(`/api/logs/${logId}`);
};

function SkeletonRows() {
  return (
    <div
      aria-hidden
      className="divide-y divide-border rounded-3xl border border-border bg-card px-5"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="space-y-2 py-4">
          <div className="h-4 w-2/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          <div className="h-3 w-3/5 animate-pulse rounded bg-muted/70 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export default function LogsArchivePage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [logToDelete, setLogToDelete] = useState<ILog | null>(null);
  const [page, setPage] = useState(() => {
    const pageParam = parseInt(searchParams.get("page") ?? "", 10);
    return pageParam > 0 ? pageParam : 1;
  });

  const {
    data: logsResponse,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["logs", page, PAGE_SIZE],
    queryFn: () => fetchLogs(page),
  });

  const pagination = logsResponse?.pagination ?? null;

  const { data: savedSessions } = useGetWorkoutSessions();

  const months = useMemo(() => {
    const sessions = groupLogsIntoSessions(
      logsResponse?.data ?? [],
      savedSessions,
    );
    const byMonth = new Map<string, typeof sessions>();
    for (const session of sessions) {
      const month = session.date.slice(0, 7);
      byMonth.set(month, [...(byMonth.get(month) ?? []), session]);
    }
    return Array.from(byMonth.entries()).map(([month, monthSessions]) => ({
      month,
      label: format(new Date(`${month}-01T00:00:00`), "MMMM yyyy"),
      sessions: monthSessions,
    }));
  }, [logsResponse, savedSessions]);

  const deleteLogMutation = useMutation({
    mutationFn: deleteLog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["recentLogs"] });
      queryClient.invalidateQueries({ queryKey: ["exerciseHistory"] });
      toast.success("Log deleted");
      setLogToDelete(null);
    },
    onError: (error: Error) => {
      console.error("Failed to delete log:", error.message);
      toast.error("Couldn't delete that log. Try again.");
    },
  });

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    router.replace(`/logs/archive?page=${newPage}`, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen pb-nav">
      <div className="mx-auto max-w-2xl p-4">
        <BackButton href="/log" />
        <PageHeader
          title="Log archive"
          subtitle="Every session you've logged. Open one to review, edit, or copy it."
        />

        {isLoading ? (
          <SkeletonRows />
        ) : error ? (
          <ErrorState
            icon={AlertCircleIcon}
            title="Couldn't load your logs"
            description="Check your connection and try again."
            action={{ label: "Try again", onClick: () => void refetch() }}
          />
        ) : months.length === 0 ? (
          <EmptyState
            icon={DumbbellIcon}
            title="No logs yet"
            description="Each workout you log lands here as a session you can open, edit, and copy."
            action={{
              label: "Log a workout",
              onClick: () => router.push("/log"),
            }}
          />
        ) : (
          <div className="space-y-6">
            {months.map(({ month, label, sessions }) => (
              <section key={month} aria-labelledby={`month-${month}`}>
                <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                  <h2 id={`month-${month}`} className="text-lg font-black">
                    {label}
                  </h2>
                  <p className="text-sm font-medium text-muted-foreground">
                    {sessions.length}{" "}
                    {sessions.length === 1 ? "session" : "sessions"}
                  </p>
                </div>
                <div className="rounded-3xl border border-border bg-card px-5 shadow-sm">
                  <WorkoutSessions
                    sessions={sessions}
                    renderExerciseActions={(log) => (
                      <div className="flex gap-2">
                        <Button asChild variant="outline" className="flex-1">
                          <Link href={`/logs/${log.id}/edit`}>
                            <PencilIcon aria-hidden />
                            Edit
                          </Link>
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1 hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setLogToDelete(log)}
                        >
                          <Trash2Icon aria-hidden />
                          Delete
                        </Button>
                      </div>
                    )}
                  />
                </div>
              </section>
            ))}

            {pagination && pagination.totalPages > 1 && (
              <nav
                aria-label="Archive pages"
                className="flex items-center justify-between gap-3"
              >
                <Button
                  variant="outline"
                  onClick={() => handlePageChange(page - 1)}
                  disabled={!pagination.hasPrevPage}
                >
                  <ChevronLeftIcon aria-hidden />
                  Newer
                </Button>
                <p className="font-mono text-sm font-semibold tabular-nums text-muted-foreground">
                  {pagination.page} / {pagination.totalPages}
                </p>
                <Button
                  variant="outline"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={!pagination.hasNextPage}
                >
                  Older
                  <ChevronRightIcon aria-hidden />
                </Button>
              </nav>
            )}
          </div>
        )}
      </div>

      <Dialog
        open={!!logToDelete}
        onOpenChange={(open) => !open && setLogToDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {logToDelete?.exerciseId?.name ?? "this log"}?
            </DialogTitle>
            <DialogDescription>
              {logToDelete &&
                `${logToDelete.sets.length} ${logToDelete.sets.length === 1 ? "set" : "sets"} from ${format(new Date(logToDelete.createdAt), "MMMM d, yyyy")}. `}
              This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setLogToDelete(null)}
              disabled={deleteLogMutation.isPending}
            >
              Keep it
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                logToDelete && deleteLogMutation.mutate(logToDelete.id)
              }
              disabled={deleteLogMutation.isPending}
            >
              {deleteLogMutation.isPending && (
                <Loader2Icon className="animate-spin" aria-hidden />
              )}
              {deleteLogMutation.isPending ? "Deleting…" : "Delete log"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
