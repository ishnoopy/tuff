import { queryClient } from "@/lib/query-client";
import { toast } from "sonner";


/** Fetch options */
interface FetchOptions extends RequestInit {
  credentials?: RequestCredentials;
  retryCount?: number;
}

/** The request could not be completed for a reason that has nothing to do with the session, so it is safe to retry. */
export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NetworkError";
  }
}

/** The server answered with a failure. `status` tells a passing outage from a request it will never accept. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * `refreshed`: new cookies are set. `rejected`: the server refused the refresh
 * token, so the session is over. `unavailable`: the answer never came or was
 * not about the session (no signal, rate limit, server error).
 */
type RefreshResult = "refreshed" | "rejected" | "unavailable";

let refreshPromise: Promise<RefreshResult> | null = null;
let hasRedirectedToLogin = false;

/** Renews the session cookies; concurrent callers share one request. */
async function refreshAuthToken(): Promise<RefreshResult> {
  if (!refreshPromise) {
    refreshPromise = (async (): Promise<RefreshResult> => {
      try {
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (refreshRes.ok) {
          queryClient.invalidateQueries({ queryKey: ["user"] });
          return "refreshed";
        }
        // Only a 401 is the server saying the session is over.
        return refreshRes.status === 401 ? "rejected" : "unavailable";
      } catch (error) {
        console.warn(
          "Session refresh did not reach the server:",
          error instanceof Error ? error.message : error,
        );
        return "unavailable";
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

function redirectToLogin() {
  if (hasRedirectedToLogin) {
    return;
  }

  hasRedirectedToLogin = true;
  toast.error("Session expired. Please login again.");
  localStorage.removeItem("logFormDrafts");
  window.location.href = "/login";
}

async function readErrorMessage(res: Response) {
  try {
    const error = await res.json();
    return error?.message ?? "An error occurred";
  } catch {
    return "An error occurred";
  }
}

/**
 * Custom fetch wrapper that handles authentication and errors
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: FetchOptions = {},
): Promise<T> {
  const retryCount = options.retryCount ?? 0;
  const maxRetries = 3;
  const isRefreshEndpoint = url === "/api/auth/refresh";

  const isFormData = options.body instanceof FormData;
  const config: FetchOptions = {
    ...options,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  };

  const res = await fetch(url, config);

  // Handle unauthorized responses by refreshing once, regardless of the backend's
  // exact 401 message ("Unauthorized", "Token expired", "Invalid token", etc.).
  if (res.status === 401) {
    if (!isRefreshEndpoint && retryCount < maxRetries) {
      const refresh = await refreshAuthToken();

      if (refresh === "refreshed") {
        // Retry the original request after the refresh cookie has been set.
        return apiFetch<T>(url, {
          ...options,
          retryCount: retryCount + 1,
        });
      }

      // A dropped connection or a rate limit mid-refresh says nothing about the session, so the lifter stays logged in.
      if (refresh === "unavailable") {
        throw new NetworkError("Couldn't reach the server. Try again.");
      }
    }

    redirectToLogin();
    throw new ApiError(await readErrorMessage(res), res.status);
  }

  if (res.status === 429) {
    const retryAfter = Number(res.headers.get("Retry-After")) || undefined;
    const message = retryAfter
      ? `Too many requests. Please try again in ${retryAfter} seconds.`
      : "Too many requests. Please try again soon.";
    // One id, so a queued save retrying in the background does not stack toasts.
    toast.error(message, { id: "rate-limited" });
    throw new ApiError(message, res.status, retryAfter);
  }

  // Handle other errors
  if (!res.ok) {
    throw new ApiError(await readErrorMessage(res), res.status);
  }

  return res.json();
}

/**
 * Convenience methods for HTTP verbs
 */
export const api = {
  get: <T = unknown>(url: string) => apiFetch<T>(url),

  post: <T = unknown>(url: string, data?: unknown) =>
    apiFetch<T>(url, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  put: <T = unknown>(url: string, data?: unknown) =>
    apiFetch<T>(url, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  patch: <T = unknown>(url: string, data?: unknown) =>
    apiFetch<T>(url, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  delete: <T = unknown>(url: string) =>
    apiFetch<T>(url, {
      method: "DELETE",
    }),

  postForm: <T = unknown>(url: string, data: FormData) =>
    apiFetch<T>(url, {
      method: "POST",
      body: data,
    }),
};
