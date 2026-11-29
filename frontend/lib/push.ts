import { api } from "@/lib/api";
import { toast } from "sonner";

// iOS suspends a backgrounded PWA, so its own timer cannot fire. The server sends a Web Push at the end of the rest instead.

/** Why this device can or cannot get rest-timer alerts. */
type PushStatus =
  | "ready"
  /** No push support here. On iPhone that means the app is not on the Home Screen. */
  | "unsupported"
  /** The lifter, or the browser on their behalf, blocked notifications. */
  | "denied"
  /** The server has no push keys (normal in local development). */
  | "not-configured"
  /** Supported and allowed, but the browser could not register with its push service. */
  | "failed";

const NOTICE_KEY = "timerAlertNotice";
const SERVICE_WORKER_WAIT_MS = 3000;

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

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

/** The active service worker, or null if none takes control in time (it is only registered in production builds). */
async function getServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), SERVICE_WORKER_WAIT_MS),
    ),
  ]);
}

/**
 * Subscribes this device to push and stores the subscription on the server.
 * Call from a tap: iOS only shows the permission prompt inside a user gesture, and only in an installed PWA.
 */
async function ensurePushSubscription(): Promise<PushStatus> {
  if (subscriptionSaved) return "ready";
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    typeof Notification === "undefined"
  ) {
    return "unsupported";
  }

  try {
    const permission =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    if (permission !== "granted") return "denied";

    const registration = await getServiceWorker();
    if (!registration) return "unsupported";

    const { data } = await api.get<{ data: { publicKey: string | null } }>(
      "/api/push/public-key",
    );
    if (!data.publicKey) return "not-configured";
    const serverKey = urlBase64ToUint8Array(data.publicKey);

    let subscription = await registration.pushManager.getSubscription();
    const subscribedKey = subscription?.options.applicationServerKey;
    // A subscription made under another key is rejected by the push service on every send, so it is replaced.
    if (
      subscription &&
      subscribedKey &&
      !sameBytes(new Uint8Array(subscribedKey), serverKey)
    ) {
      await subscription.unsubscribe();
      subscription = null;
    }

    subscription ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: serverKey,
    });

    await api.post("/api/push/subscriptions", subscription.toJSON());
    subscriptionSaved = true;
    return "ready";
  } catch (error) {
    warn("subscribing", error);
    return "failed";
  }
}

/** One line on why alerts are off and what fixes it, or null when there is nothing the lifter can do. */
function noticeFor(status: PushStatus): string | null {
  switch (status) {
    case "unsupported":
      return /iPad|iPhone|iPod/.test(navigator.userAgent)
        ? "To get an alert when rest ends, add TUFF to your Home Screen and open it from there."
        : "This browser can't send an alert when rest ends. The on-screen timer still works.";
    case "denied":
      return "Rest alerts are off. Allow notifications for TUFF in your browser or phone settings to turn them on.";
    case "failed":
      return "This browser couldn't set up rest alerts. Some browsers block push by default; check its privacy settings.";
    default:
      return null;
  }
}

/** Explains a missing alert once per cause, so a lifter is not left wondering and is not nagged every set. */
function explainOnce(status: PushStatus) {
  const notice = noticeFor(status);
  if (!notice) return;

  try {
    if (localStorage.getItem(NOTICE_KEY) === status) return;
    localStorage.setItem(NOTICE_KEY, status);
  } catch (error) {
    warn("remembering the notice", error);
  }
  toast.info(notice, { duration: 8000 });
}

/** Asks the server to push "rest is over" after the given seconds. Replaces any pending one. */
export async function scheduleRestTimerPush(
  seconds: number,
  exerciseName?: string | null,
) {
  try {
    const status = await ensurePushSubscription();
    if (status !== "ready") {
      explainOnce(status);
      return;
    }
    // Alerts work again, so a later failure should be explained afresh.
    localStorage.removeItem(NOTICE_KEY);
    await api.post("/api/push/rest-timer", {
      seconds,
      exerciseName: exerciseName ?? undefined,
    });
  } catch (error) {
    warn("scheduling", error);
  }
}

interface TestPushResult {
  configured: boolean;
  devices: number;
  sent: number;
  errors: string[];
}

/**
 * Sends a test alert to this lifter's devices and says, in one line, what happened.
 * Call from a tap, for the same permission-prompt reason as the timer.
 */
export async function sendTestPush(): Promise<{ ok: boolean; message: string }> {
  try {
    const status = await ensurePushSubscription();
    if (status !== "ready") {
      return {
        ok: false,
        message:
          noticeFor(status) ??
          "Rest alerts aren't set up on this server yet.",
      };
    }

    const { data } = await api.post<{ data: TestPushResult }>(
      "/api/push/test",
    );
    if (data.sent > 0) {
      return {
        ok: true,
        message:
          "Test alert sent. If nothing shows up, check that notifications and Focus allow TUFF.",
      };
    }
    // The server no longer has this device, so the next attempt must save it again.
    subscriptionSaved = false;
    return {
      ok: false,
      message: data.errors[0] ?? "No device is registered yet. Tap again.",
    };
  } catch (error) {
    warn("testing", error);
    return {
      ok: false,
      message: "Couldn't reach the server to send a test alert.",
    };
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
