import { localDateOf } from "@/lib/food/dates";
import { useSyncExternalStore } from "react";

const MINUTE_MS = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 10_000);
  // Timers stop while the phone is locked, so an app left open overnight has to look again when it returns.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const currentMinute = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

/**
 * The current time, to the minute, and today's date. Null on the server, whose clock is not the user's.
 * For display only: read the clock again at the moment something is saved.
 */
export function useNow(): { now: Date; today: string } | null {
  const minute = useSyncExternalStore(subscribe, currentMinute, () => null);
  if (minute === null) return null;
  const now = new Date(minute);
  return { now, today: localDateOf(now) };
}
