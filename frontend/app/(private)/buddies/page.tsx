"use client";

import { useUser } from "@/app/providers";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useBuddyActivity,
  useEstablishBuddy,
  useMutuals,
  useNudgeBuddy,
  type BuddyLastSession,
  type BuddyStreak,
  type MutualItem,
} from "@/hooks/query/useBuddies";
import { api } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict, isToday } from "date-fns";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  FlameIcon,
  HandFistIcon,
  Loader2Icon,
  SearchIcon,
  UserIcon,
  UserPlusIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

type BuddyUser = MutualItem["user"];

interface SearchUsersResponse {
  data: BuddyUser[];
}

const displayName = (user: BuddyUser) => user.firstName || `@${user.username}`;

function Avatar({ user }: { user: BuddyUser }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
      {user.avatar ? (
        <Image
          src={user.avatar}
          alt=""
          width={48}
          height={48}
          className="h-full w-full object-cover"
          unoptimized
        />
      ) : (
        <UserIcon className="size-5 text-muted-foreground" aria-hidden />
      )}
    </span>
  );
}

/** One line on what a buddy last did: today's session, or how long it has been. */
function LastSession({ session }: { session: BuddyLastSession | null }) {
  if (!session) {
    return (
      <p className="truncate text-sm font-medium text-muted-foreground">
        Hasn&apos;t logged a workout yet
      </p>
    );
  }

  const loggedAt = new Date(session.lastLoggedAt);

  if (isToday(loggedAt)) {
    return (
      <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-foreground">
        <CheckCircle2Icon
          className="size-4 shrink-0 text-chart-4"
          aria-hidden
        />
        <span className="truncate">
          Trained today · {session.workoutTitle}
          {session.durationMinutes ? ` · ${session.durationMinutes} min` : ""}
        </span>
      </p>
    );
  }

  return (
    <p className="truncate text-sm font-medium text-muted-foreground">
      {session.workoutTitle} ·{" "}
      {formatDistanceToNowStrict(loggedAt, { addSuffix: true })}
    </p>
  );
}

/**
 * Says what the shared streak needs today, if anything. Most days the answer is
 * "nothing", and saying so is the point: nobody should open the app on a rest day just to check.
 */
function StreakNote({ streak }: { streak?: BuddyStreak }) {
  if (!streak || streak.sharedToday) return null;

  if (streak.expiringCount) {
    return (
      <p className="truncate text-sm font-black text-accent">
        Both bump today to save your {streak.expiringCount}-day streak
      </p>
    );
  }
  if (streak.currentCount === 0 || streak.restDaysLeft == null) return null;

  return (
    <p className="truncate text-sm font-medium text-muted-foreground">
      {streak.restDaysLeft > 0
        ? `Streak holds ${streak.restDaysLeft} more rest ${streak.restDaysLeft === 1 ? "day" : "days"}`
        : "Last rest day. Bump tomorrow to keep the streak"}
    </p>
  );
}

function FistBumpButton({
  item,
  isPending,
  onBump,
}: {
  item: MutualItem;
  isPending: boolean;
  onBump: () => void;
}) {
  const sent = item.nudgeStatus?.iNudgedToday ?? false;
  const received = item.nudgeStatus?.theyNudgedToday ?? false;

  if (sent) {
    return (
      <span className="flex h-11 shrink-0 items-center gap-1.5 px-2 text-sm font-black text-muted-foreground">
        <CheckIcon className="size-4" aria-hidden />
        {received ? "Both in" : "Sent"}
      </span>
    );
  }

  return (
    <Button
      // Gold only when the buddy is waiting on a reply; that is the one bump that matters.
      variant={received ? "default" : "outline"}
      className="shrink-0"
      disabled={isPending}
      onClick={onBump}
      aria-label={`${received ? "Bump back" : "Fist bump"} ${displayName(item.user)}`}
    >
      {isPending ? (
        <Loader2Icon
          className="animate-spin motion-reduce:animate-none"
          aria-hidden
        />
      ) : (
        <HandFistIcon aria-hidden />
      )}
      {received ? "Bump back" : "Bump"}
    </Button>
  );
}

function SkeletonRows() {
  return (
    <div
      aria-hidden
      className="divide-y divide-border rounded-3xl border border-border bg-card px-4"
    >
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-4">
          <span className="size-12 shrink-0 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-1/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="block h-3 w-2/3 animate-pulse rounded bg-muted/70 motion-reduce:animate-none" />
          </span>
        </div>
      ))}
    </div>
  );
}

function FindPeople() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: users = [], isFetching } = useQuery({
    queryKey: ["user-search", debouncedSearch],
    queryFn: () =>
      api.get<SearchUsersResponse>(
        `/api/users/search?q=${encodeURIComponent(debouncedSearch)}&limit=8`,
      ),
    select: (response) => response.data,
    enabled: debouncedSearch.length >= 2,
  });

  return (
    <section aria-labelledby="find-people" className="space-y-2">
      <h2 id="find-people" className="px-1 text-lg font-black">
        Find people
      </h2>
      <p className="px-1 text-sm font-medium text-muted-foreground">
        Follow each other and they show up above, ready to add as a buddy.
      </p>
      <div className="relative">
        <SearchIcon
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search people by name or username"
          placeholder="Search by name or username"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-12 pl-12 placeholder:text-muted-foreground"
        />
      </div>

      {debouncedSearch.length >= 2 && (
        <div className="divide-y divide-border rounded-3xl border border-border bg-card px-4">
          {users.map((user) => (
            <Link
              key={user.id}
              href={`/u/${user.username}`}
              className="flex min-h-16 items-center gap-3 py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60"
            >
              <Avatar user={user} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-black">
                  @{user.username}
                </span>
                <span className="block truncate text-sm font-medium text-muted-foreground">
                  {[user.firstName, user.lastName].filter(Boolean).join(" ") ||
                    "TUFF lifter"}
                </span>
              </span>
            </Link>
          ))}
          {users.length === 0 && (
            <p className="py-4 text-sm font-medium text-muted-foreground">
              {isFetching
                ? "Searching…"
                : `Nobody matches “${debouncedSearch}”.`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default function BuddiesPage() {
  const { user } = useUser();
  const {
    data: mutuals,
    isLoading,
    error,
    refetch,
  } = useMutuals(user?.username);
  const { data: activity } = useBuddyActivity();
  const queryClient = useQueryClient();
  const nudge = useNudgeBuddy(user?.username);
  const establish = useEstablishBuddy(user?.username);

  const buddies = mutuals?.filter((item) => item.isBuddy && item.buddyId) ?? [];
  const candidates = mutuals?.filter((item) => !item.isBuddy) ?? [];

  const trainedToday = buddies.filter((item) => {
    const session = activity?.get(item.user.id);
    return session && isToday(new Date(session.lastLoggedAt));
  }).length;
  const waitingOnYou = buddies.filter(
    (item) =>
      item.nudgeStatus?.theyNudgedToday && !item.nudgeStatus?.iNudgedToday,
  ).length;
  // One line that answers "do I need to do anything here?" before the list does.
  const summary =
    buddies.length === 0
      ? "See who trained, and give a push to who hasn't."
      : waitingOnYou > 0
        ? `${waitingOnYou} ${waitingOnYou === 1 ? "buddy is" : "buddies are"} waiting on a bump back.`
        : trainedToday === buddies.length
          ? buddies.length === 1
            ? "Your buddy trained today."
            : `All ${buddies.length} buddies trained today.`
          : `${trainedToday} of ${buddies.length} trained today.`;

  return (
    <div className="min-h-screen pb-nav">
      <div className="mx-auto max-w-2xl space-y-6 p-4">
        <PageHeader
          title="Buddies"
          subtitle={summary}
        />

        {isLoading || !user ? (
          <SkeletonRows />
        ) : error ? (
          <ErrorState
            icon={AlertCircleIcon}
            title="Couldn't load your buddies"
            description="Check your connection and try again."
            action={{ label: "Try again", onClick: () => void refetch() }}
          />
        ) : (
          <>
            {buddies.length > 0 ? (
              <ul className="divide-y divide-border rounded-3xl border border-border bg-card px-4 shadow-sm">
                {buddies.map((item) => (
                  <li
                    key={item.buddyId}
                    className="flex min-h-[4.5rem] items-center gap-3 py-3"
                  >
                    <Link
                      href={`/u/${item.user.username}`}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60"
                    >
                      <Avatar user={item.user} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-base font-black leading-tight">
                            {displayName(item.user)}
                          </span>
                          <span
                            className="flex shrink-0 items-center gap-0.5 font-mono text-xs font-semibold tabular-nums text-muted-foreground"
                            aria-label={`${item.streak?.currentCount ?? 0} day shared streak`}
                          >
                            <FlameIcon className="size-3.5" aria-hidden />
                            {item.streak?.currentCount ?? 0}
                          </span>
                        </span>
                        <LastSession
                          session={activity?.get(item.user.id) ?? null}
                        />
                        <StreakNote streak={item.streak} />
                      </span>
                    </Link>
                    <FistBumpButton
                      item={item}
                      isPending={
                        nudge.isPending && nudge.variables === item.buddyId
                      }
                      onBump={() => nudge.mutate(item.buddyId!)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-3xl border border-border bg-card px-5 py-8 text-center">
                <h2 className="text-xl font-black">No gym buddies yet</h2>
                <p className="mx-auto mt-1 max-w-xs text-sm font-medium text-muted-foreground">
                  {candidates.length > 0
                    ? "Add someone below. You'll see when they train and keep a streak going together."
                    : "A buddy starts as a mutual follow. Find a friend below, follow each other, then add them here."}
                </p>
              </div>
            )}

            {candidates.length > 0 && (
              <section aria-labelledby="add-buddy" className="space-y-2">
                <h2 id="add-buddy" className="px-1 text-lg font-black">
                  Add a buddy
                </h2>
                <ul className="divide-y divide-border rounded-3xl border border-border bg-card px-4">
                  {candidates.map((item) => {
                    const isAdding =
                      establish.isPending &&
                      establish.variables === item.user.id;

                    return (
                      <li
                        key={item.user.id}
                        className="flex items-center gap-3 py-3"
                      >
                        <Avatar user={item.user} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base font-black leading-tight">
                            {displayName(item.user)}
                          </span>
                          <span className="block truncate text-sm font-medium text-muted-foreground">
                            You follow each other
                          </span>
                        </span>
                        <Button
                          variant="outline"
                          className="shrink-0"
                          disabled={isAdding}
                          onClick={() =>
                            establish.mutate(item.user.id, {
                              // The new buddy's last session was not fetched while they were only a follow.
                              onSuccess: () =>
                                queryClient.invalidateQueries({
                                  queryKey: ["buddyActivity"],
                                }),
                            })
                          }
                        >
                          {isAdding ? (
                            <Loader2Icon
                              className="animate-spin motion-reduce:animate-none"
                              aria-hidden
                            />
                          ) : (
                            <UserPlusIcon aria-hidden />
                          )}
                          Add
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <FindPeople />
          </>
        )}
      </div>
    </div>
  );
}
