import * as webPush from "web-push";
import { config } from "../config.js";

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export const vapidPublicKey = config.FCM_VAPID_PUBLIC_KEY;

// Push services reject a subject that is not https: or mailto:, so local http://localhost counts as not configured.
const vapidSubject = config.VAPID_SUBJECT ?? config.FRONTEND_URL;

export const isPushConfigured =
  Boolean(config.FCM_VAPID_PUBLIC_KEY && config.FCM_VAPID_PRIVATE_KEY) &&
  /^(https:|mailto:)/.test(vapidSubject);

/**
 * Sends one Web Push message.
 * Returns "gone" when the push service says the subscription no longer exists, so the caller can delete it.
 */
export async function sendPush(
  target: PushTarget,
  payload: Record<string, unknown>,
): Promise<"sent" | "gone"> {
  try {
    await webPush.sendNotification(
      {
        endpoint: target.endpoint,
        keys: { p256dh: target.p256dh, auth: target.auth },
      },
      JSON.stringify(payload),
      {
        vapidDetails: {
          subject: vapidSubject,
          publicKey: config.FCM_VAPID_PUBLIC_KEY!,
          privateKey: config.FCM_VAPID_PRIVATE_KEY!,
        },
        // A rest-timer alert is useless a few minutes late.
        TTL: 120,
        urgency: "high",
        timeout: 10_000,
      },
    );
    return "sent";
  } catch (error) {
    if (
      error instanceof webPush.WebPushError &&
      (error.statusCode === 404 || error.statusCode === 410)
    ) {
      return "gone";
    }
    throw error;
  }
}

/**
 * A short, secret-free reason for a failed push: the push service's status
 * and its own explanation (Apple answers e.g. 403 BadJwtToken).
 */
export function describePushError(error: unknown): string {
  if (error instanceof webPush.WebPushError) {
    const detail = error.body.trim().slice(0, 160);
    return `Push service answered ${error.statusCode}${detail ? `: ${detail}` : ""}`;
  }
  return error instanceof Error ? error.message : String(error);
}
