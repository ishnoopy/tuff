import {
  describePushError,
  isPushConfigured,
  sendPush,
} from "../lib/web-push.js";
import * as pushSubscriptionRepository from "../repositories/push-subscription.repository.js";
import { logger } from "../utils/logger.js";

// The client cancels the push when it finishes the countdown on screen; this head start lets that cancel win.
const FOREGROUND_GRACE_MS = 1500;

// ponytail: in-process timers, lost on restart and wrong with more than one backend instance.
// Rest timers last minutes, so a restart costs at most one alert. Move to a Redis delayed queue if that changes.
const restTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Stores a device's push subscription for a user.
 * Side effects: upserts by endpoint, so re-subscribing the same device never duplicates.
 * Does NOT: validate that the endpoint is reachable.
 */
export async function saveSubscriptionService(
  userId: string,
  subscription: { endpoint: string; p256dh: string; auth: string },
) {
  return pushSubscriptionRepository.upsertByEndpoint({
    userId,
    ...subscription,
  });
}

/**
 * Schedules the "rest is over" push for a user.
 * Rules: one pending timer per user; scheduling again replaces it.
 * Side effects: sends a push to every device of the user when it fires.
 * Does NOT: persist the timer; see the note on restTimers.
 */
export function scheduleRestTimerPushService(
  userId: string,
  seconds: number,
  exerciseName?: string,
) {
  cancelRestTimerPushService(userId);
  if (!isPushConfigured) return;

  restTimers.set(
    userId,
    setTimeout(
      () => {
        restTimers.delete(userId);
        sendRestTimerPush(userId, exerciseName).catch((error: unknown) => {
          logger.error("Rest timer push failed", {
            userId,
            error: error instanceof Error ? error.message : String(error),
          });
        });
      },
      seconds * 1000 + FOREGROUND_GRACE_MS,
    ),
  );
}

/**
 * Cancels a user's pending rest-timer push, if any.
 * Does NOT: recall a push that has already been sent.
 */
export function cancelRestTimerPushService(userId: string) {
  const timer = restTimers.get(userId);
  if (timer) clearTimeout(timer);
  restTimers.delete(userId);
}

async function sendRestTimerPush(userId: string, exerciseName?: string) {
  const subscriptions = await pushSubscriptionRepository.findByUserId(userId);

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        const result = await sendPush(subscription, {
          title: "Rest's over. Back to it.",
          body: exerciseName
            ? `Next set: ${exerciseName}`
            : "Time for your next set.",
          tag: "rest-timer",
          url: "/log",
        });
        if (result === "gone") {
          await pushSubscriptionRepository.deleteByEndpoint(
            subscription.endpoint,
          );
        }
      } catch (error) {
        // One dead device must not stop the others.
        // Includes the push service's own status and reason, which the bare message leaves out.
        logger.error("Push to one device failed", {
          userId,
          error: describePushError(error),
        });
      }
    }),
  );
}

/**
 * Sends a push to every device of the user right now and reports what each push service answered.
 * Exists so a lifter (or support) can tell "alerts are off" from "the push was rejected" without server access.
 * Side effects: deletes subscriptions the push service reports as gone.
 * Does NOT: touch the pending rest timer.
 */
export async function sendTestPushService(userId: string) {
  if (!isPushConfigured) {
    return { configured: false, devices: 0, sent: 0, errors: [] as string[] };
  }

  const subscriptions = await pushSubscriptionRepository.findByUserId(userId);
  const errors: string[] = [];
  let sent = 0;

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        const result = await sendPush(subscription, {
          title: "Rest alerts are working",
          body: "This is what you'll get when a rest timer ends.",
          tag: "rest-timer-test",
          url: "/utility",
        });
        if (result === "gone") {
          await pushSubscriptionRepository.deleteByEndpoint(
            subscription.endpoint,
          );
          errors.push("This device's subscription had expired. Try again.");
        } else {
          sent += 1;
        }
      } catch (error) {
        const reason = describePushError(error);
        logger.error("Test push failed", { userId, error: reason });
        errors.push(reason);
      }
    }),
  );

  return { configured: true, devices: subscriptions.length, sent, errors };
}
