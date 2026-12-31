import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Counted from each app start, so it can be shorter than the stored cache's lifetime.
      // Browser timers overflow past 24 days: a longer value would drop queries at once.
      gcTime: 24 * 60 * 60 * 1000,
      retry: (failureCount, error) => {
        if (
          error instanceof Error &&
          error.message.includes("Too many requests")
        ) {
          return false;
        }
        return failureCount < 3;
      },
    },
    mutations: {
      retry: (failureCount, error) => {
        if (
          error instanceof Error &&
          error.message.includes("Too many requests")
        ) {
          return false;
        }
        return false;
      },
    },
  },
});
