import { api } from "@/lib/api";

// iOS suspends a backgrounded PWA, so its own timer cannot fire. The server sends a Web Push at the end of the rest instead.

let subscriptionSaved = false;

const warn = (step: string, error: unknown) =>
  console.warn(
    `Timer alerts: ${step} failed:`,
    error instanceof Error ? error.message : error,
  );

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

/**
 * Subscribes this device to push and stores the subscription on the server.
 * Call from a tap: iOS only shows the permission prompt inside a user gesture, and only in an installed PWA.
 * Resolves false when push is unsupported, not configured, or the user declined.
 */
export async function ensurePushSubscription(): Promise<boolean> {
  if (subscriptionSaved) return true;
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    typeof Notification === "undefined"
  ) {
    return false;
  }

  try {
    const permission =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    if (permission !== "granted") return false;

    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return false;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const { data } = await api.get<{ data: { publicKey: string | null } }>(
        "/api/push/public-key",
      );
      if (!data.publicKey) return false;
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.publicKey),
      });
    }

    await api.post("/api/push/subscriptions", subscription.toJSON());
    subscriptionSaved = true;
    return true;
  } catch (error) {
    warn("subscribing", error);
    return false;
  }
}

/** Asks the server to push "rest is over" after the given seconds. Replaces any pending one. */
export async function scheduleRestTimerPush(
  seconds: number,
  exerciseName?: string | null,
) {
  try {
    if (!(await ensurePushSubscription())) return;
    await api.post("/api/push/rest-timer", {
      seconds,
      exerciseName: exerciseName ?? undefined,
    });
  } catch (error) {
    warn("scheduling", error);
  }
}

/** Cancels the pending server push: the timer was paused, stopped, or finished on screen. */
export async function cancelRestTimerPush() {
  if (!subscriptionSaved) return;
  try {
    await api.delete("/api/push/rest-timer");
  } catch (error) {
    warn("cancelling", error);
  }
}
