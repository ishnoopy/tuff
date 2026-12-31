import { useRouter } from "next/navigation";
import { useCallback } from "react";

type WindowWithNavigation = Window & { navigation?: { canGoBack: boolean } };

/** `history.length` also counts other sites, so a shared link would leave Tuff. Older iPhones have only that. */
function canGoBack(): boolean {
  const { navigation } = window as WindowWithNavigation;
  return navigation?.canGoBack ?? window.history.length > 1;
}

/**
 * Hook to leave a screen the way the phone's own back gesture does.
 * `fallback` is for a screen opened directly, where there is nothing to go back to.
 */
export function useGoBack(fallback: string) {
  const router = useRouter();
  return useCallback(() => {
    if (canGoBack()) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}
