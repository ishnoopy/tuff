import { ApiError, NetworkError } from "@/lib/api";

const MAX_BACKOFF_MS = 30_000;

/**
 * True when the same save can still succeed later: no signal, a deploy or
 * outage (5xx), or a rate limit. Any other answer is final.
 */
export function canStillSucceed(error: Error): boolean {
  if (error instanceof ApiError) {
    return error.status >= 500 || error.status === 429;
  }
  // `fetch` rejects with a TypeError when the request never reached the server.
  return error instanceof TypeError || error instanceof NetworkError;
}

/** Waits as long as the server asked, else backs off up to 30 seconds. */
export function saveRetryDelay(attempt: number, error: Error): number {
  if (error instanceof ApiError && error.retryAfterSeconds) {
    return error.retryAfterSeconds * 1000;
  }
  return Math.min(1000 * 2 ** attempt, MAX_BACKOFF_MS);
}

/** Mutation options for a queued save. One bar of signal is "online" yet drops requests, so it retries until it lands. */
export const retryUntilSent = {
  retry: (_failureCount: number, error: Error) => canStillSucceed(error),
  retryDelay: saveRetryDelay,
};
