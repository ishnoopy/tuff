import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Matches the offline cache's lifetime; a shorter one would drop cached queries before they are saved.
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
